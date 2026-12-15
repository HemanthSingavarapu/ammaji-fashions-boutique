import json
import urllib.request
import urllib.parse
import urllib.error
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, Response, BackgroundTasks
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload, selectinload

from app.config import settings
from app.database import get_db
from app import models, schemas
from app.security import get_current_admin
from app.email_service import send_order_status_update
from app.realtime import notify_storefront
from app.upi_service import get_effective_upi_config
from app.storefront_config import get_storefront_config, save_storefront_config

router = APIRouter(prefix="/api/admin", tags=["admin"])

class CategoryRef(BaseModel):
    id: Optional[int] = None

class AdminDesignCreate(BaseModel):
    name: str
    price: float
    description: Optional[str] = None
    imageUrl: Optional[str] = None
    active: bool = True
    featured: bool = False
    categoryId: Optional[int] = None
    category: Optional[CategoryRef] = None

class AdminDesignUpdate(BaseModel):
    name: Optional[str] = None
    price: Optional[float] = None
    description: Optional[str] = None
    imageUrl: Optional[str] = None
    active: Optional[bool] = None
    featured: Optional[bool] = None
    categoryId: Optional[int] = None
    category: Optional[CategoryRef] = None

def get_order_query(db: Session):
    return db.query(models.Order).options(
        joinedload(models.Order.user),
        joinedload(models.Order.design).joinedload(models.Design.category),
        joinedload(models.Order.measurement),
        selectinload(models.Order.statusHistory)
    )

@router.get("/orders", response_model=List[schemas.OrderResponse])
def get_all_orders(
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    return get_order_query(db).order_by(models.Order.createdAt.desc()).all()

@router.get("/orders/{id}", response_model=schemas.OrderResponse)
def get_order_by_id(
    id: int,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    order = get_order_query(db).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order

@router.get("/users", response_model=List[schemas.UserResponse])
def get_all_users(
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    try:
        from app.persistent_store import sync_persistent_users
        sync_persistent_users(db)
    except Exception:
        pass
    return db.query(models.User).order_by(models.User.createdAt.desc()).all()

@router.delete("/users/{id}")
def delete_user(
    id: int,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    user = db.query(models.User).filter(models.User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Admin cannot delete their own account")
    if user.role == "ADMIN":
        raise HTTPException(status_code=400, detail="Cannot delete an admin account")

    user_email = user.email
    user_mobile = user.mobile

    # 1. Clean up user's active device sessions
    db.query(models.UserSession).filter(models.UserSession.userId == user.id).delete()

    # 2. Clean up user's wishlist items
    db.query(models.WishlistItem).filter(models.WishlistItem.userId == user.id).delete()

    # 3. Clean up user measurements
    db.query(models.UserMeasurement).filter(models.UserMeasurement.userId == user.id).delete()

    # 4. Clean up user orders and associated records
    user_orders = db.query(models.Order).filter(models.Order.userId == user.id).all()
    for o in user_orders:
        db.query(models.Payment).filter(models.Payment.orderId == o.id).delete()
        db.query(models.OrderStatusHistory).filter(models.OrderStatusHistory.orderId == o.id).delete()
        db.query(models.Measurement).filter(models.Measurement.orderId == o.id).delete()
        db.delete(o)

    # 5. Delete user from the database
    db.delete(user)
    db.commit()

    # 6. Remove user from the persistent registry so they do not reappear on restart/deploy
    try:
        from app.persistent_store import remove_user_from_registry
        remove_user_from_registry(user_email, user_mobile)
    except Exception as e:
        print(f"Persistent registry removal note: {e}")

    return {"message": f"User {user_email} successfully and permanently deleted from database"}

@router.put("/orders/{id}/status", response_model=schemas.OrderResponse)
def update_order_status(
    id: int,
    status: str = Query(...),
    comment: str = Query(...),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    order = db.query(models.Order).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.orderStatus == "CANCELLED":
        raise HTTPException(
            status_code=400,
            detail="Order was cancelled by the customer and its status cannot be modified."
        )
    if order.orderStatus == "DELIVERED":
        raise HTTPException(
            status_code=400,
            detail="Order has already been delivered and its status is locked."
        )

    order.orderStatus = status
    db.commit()

    history = models.OrderStatusHistory(
        orderId=order.id,
        status=status,
        comment=comment,
        updatedBy="Admin"
    )
    db.add(history)
    db.commit()
    notify_storefront("orders")

    # Trigger email notification asynchronously without blocking response
    if order.user and order.user.email:
        background_tasks.add_task(
            send_order_status_update,
            to_email=order.user.email,
            customer_name=order.user.name or "Customer",
            order_number=order.orderNumber,
            new_status=status,
            comment=comment
        )

    return get_order_query(db).filter(models.Order.id == id).first()

@router.put("/orders/{id}/verify-payment", response_model=schemas.OrderResponse)
def verify_payment(
    id: int,
    background_tasks: BackgroundTasks = BackgroundTasks(),
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    order = db.query(models.Order).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.orderStatus == "CANCELLED":
        raise HTTPException(status_code=400, detail="Cannot verify payment for a cancelled order")
    if order.orderStatus == "DELIVERED":
        raise HTTPException(status_code=400, detail="Cannot modify payment status for a delivered order")

    order.paymentStatus = "SUCCESS"
    order.orderStatus = "PAYMENT_CONFIRMED"

    payment = db.query(models.Payment).filter(models.Payment.orderId == order.id).first()
    if payment:
        payment.status = "SUCCESS"
        payment.verifiedBy = admin.email
        payment.verifiedAt = datetime.utcnow()
        payment.rejectionReason = None

    history = models.OrderStatusHistory(
        orderId=order.id,
        status="PAYMENT_CONFIRMED",
        comment=f"Payment verified independently by Admin ({admin.email}) against bank statement. Order slot confirmed for workshop.",
        updatedBy="Admin"
    )
    db.add(history)
    db.commit()
    notify_storefront("orders")

    if order.user and order.user.email:
        background_tasks.add_task(
            send_order_status_update,
            to_email=order.user.email,
            customer_name=order.user.name or "Customer",
            order_number=order.orderNumber,
            new_status="PAYMENT_CONFIRMED",
            comment="Your payment has been successfully verified! Atelier stitching has been scheduled."
        )

    return get_order_query(db).filter(models.Order.id == id).first()

@router.put("/orders/{id}/reject-payment", response_model=schemas.OrderResponse)
def reject_payment(
    id: int,
    reason: str = Query("UTR reference not found in bank statement"),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    order = db.query(models.Order).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.orderStatus == "CANCELLED":
        raise HTTPException(status_code=400, detail="Cannot reject payment for a cancelled order")
    if order.orderStatus == "DELIVERED":
        raise HTTPException(status_code=400, detail="Cannot modify payment status for a delivered order")

    order.paymentStatus = "REJECTED"
    if order.orderStatus == "PAYMENT_UNDER_REVIEW":
        order.orderStatus = "ORDER_PLACED"
    payment = db.query(models.Payment).filter(models.Payment.orderId == order.id).first()
    if payment:
        payment.status = "REJECTED"
        payment.rejectionReason = reason
        payment.verifiedBy = admin.email
        payment.verifiedAt = datetime.utcnow()

    history = models.OrderStatusHistory(
        orderId=order.id,
        status="ORDER_PLACED",
        comment=f"Payment UTR verification failed: {reason}. Please re-submit valid transaction reference.",
        updatedBy="Admin"
    )
    db.add(history)
    db.commit()
    notify_storefront("orders")

    if order.user and order.user.email:
        background_tasks.add_task(
            send_order_status_update,
            to_email=order.user.email,
            customer_name=order.user.name or "Customer",
            order_number=order.orderNumber,
            new_status="PAYMENT_REJECTED",
            comment=f"Payment verification failed: {reason}. Please check your UTR or contact us."
        )

    return get_order_query(db).filter(models.Order.id == id).first()

# --- Categories Management ---
@router.post("/categories", response_model=schemas.CategoryResponse)
def create_category(
    category: schemas.CategoryCreate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    new_cat = models.Category(
        name=category.name,
        description=category.description,
        image=category.image,
        active=category.active
    )
    db.add(new_cat)
    db.commit()
    db.refresh(new_cat)
    notify_storefront("categories")
    return new_cat

@router.put("/categories/{id}", response_model=schemas.CategoryResponse)
def update_category(
    id: int,
    category_details: schemas.CategoryUpdate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    cat = db.query(models.Category).filter(models.Category.id == id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    if category_details.name is not None:
        cat.name = category_details.name
    if category_details.description is not None:
        cat.description = category_details.description
    if category_details.image is not None:
        cat.image = category_details.image
    if category_details.active is not None:
        cat.active = category_details.active

    db.commit()
    db.refresh(cat)
    notify_storefront("categories")
    return cat

@router.delete("/categories/{id}")
def delete_category(
    id: int,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    cat = db.query(models.Category).filter(models.Category.id == id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    # Detach linked designs before deleting category to avoid foreign key errors
    db.query(models.Design).filter(models.Design.categoryId == id).update({"categoryId": None})
    db.delete(cat)
    db.commit()
    notify_storefront("categories")
    return Response(status_code=status.HTTP_200_OK)

# --- Designs Management ---
@router.post("/designs", response_model=schemas.DesignResponse)
def create_design(
    design: AdminDesignCreate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    cat_id = design.category.id if (design.category and design.category.id) else design.categoryId
    new_design = models.Design(
        name=design.name,
        price=design.price,
        description=design.description,
        imageUrl=design.imageUrl,
        categoryId=cat_id,
        active=design.active,
        featured=design.featured
    )
    db.add(new_design)
    db.commit()
    db.refresh(new_design)
    notify_storefront("designs")
    return db.query(models.Design).options(joinedload(models.Design.category)).filter(models.Design.id == new_design.id).first()

@router.put("/designs/{id}", response_model=schemas.DesignResponse)
def update_design(
    id: int,
    design_details: AdminDesignUpdate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    design = db.query(models.Design).filter(models.Design.id == id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")

    if design_details.name is not None:
        design.name = design_details.name
    if design_details.price is not None:
        design.price = design_details.price
    if design_details.description is not None:
        design.description = design_details.description
    if design_details.imageUrl is not None:
        design.imageUrl = design_details.imageUrl
    if design_details.active is not None:
        design.active = design_details.active
    if design_details.featured is not None:
        design.featured = design_details.featured

    cat_id = design_details.category.id if (design_details.category and design_details.category.id) else design_details.categoryId
    if cat_id is not None:
        design.categoryId = cat_id

    db.commit()
    notify_storefront("designs")
    return db.query(models.Design).options(joinedload(models.Design.category)).filter(models.Design.id == id).first()

@router.delete("/designs/{id}")
def delete_design(
    id: int,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    design = db.query(models.Design).filter(models.Design.id == id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")

    db.delete(design)
    db.commit()
    notify_storefront("designs")
    return Response(status_code=status.HTTP_200_OK)

# --- Hero Carousel Management ---
@router.get("/carousel", response_model=List[schemas.CarouselSlideResponse])
def admin_get_carousel_slides(
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    return (
        db.query(models.CarouselSlide)
        .order_by(models.CarouselSlide.displayOrder.asc(), models.CarouselSlide.id.asc())
        .all()
    )

@router.post("/carousel", response_model=schemas.CarouselSlideResponse)
def create_carousel_slide(
    slide: schemas.CarouselSlideCreate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    new_slide = models.CarouselSlide(
        eyebrow=slide.eyebrow,
        title=slide.title,
        subtitle=slide.subtitle,
        ctaText=slide.ctaText or "EXPLORE DESIGNS",
        ctaLink=slide.ctaLink or "/catalogue",
        imageUrl=slide.imageUrl,
        displayOrder=slide.displayOrder or 0,
        active=slide.active,
    )
    db.add(new_slide)
    db.commit()
    db.refresh(new_slide)
    notify_storefront("carousel")
    return new_slide

@router.put("/carousel/{id}", response_model=schemas.CarouselSlideResponse)
def update_carousel_slide(
    id: int,
    slide_details: schemas.CarouselSlideUpdate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    slide = db.query(models.CarouselSlide).filter(models.CarouselSlide.id == id).first()
    if not slide:
        raise HTTPException(status_code=404, detail="Carousel slide not found")

    for field in ["eyebrow", "title", "subtitle", "ctaText", "ctaLink", "imageUrl", "displayOrder", "active"]:
        val = getattr(slide_details, field)
        if val is not None:
            setattr(slide, field, val)

    db.commit()
    db.refresh(slide)
    notify_storefront("carousel")
    return slide

@router.delete("/carousel/{id}")
def delete_carousel_slide(
    id: int,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    slide = db.query(models.CarouselSlide).filter(models.CarouselSlide.id == id).first()
    if not slide:
        raise HTTPException(status_code=404, detail="Carousel slide not found")

    db.delete(slide)
    db.commit()
    notify_storefront("carousel")
    return Response(status_code=status.HTTP_200_OK)

# --- UPI Payment Settings ---
@router.get("/upi-settings", response_model=schemas.UpiSettingsResponse)
def get_admin_upi_settings(
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    upi_vpa, upi_payee_name, lock_amount, source = get_effective_upi_config(db)
    return {
        "upiVpa": upi_vpa,
        "upiPayeeName": upi_payee_name,
        "lockAmountInQr": lock_amount,
        "upiConfigured": bool(upi_vpa) and upi_vpa.lower() != "ammajifashions@upi",
        "source": source
    }

@router.put("/upi-settings", response_model=schemas.UpiSettingsResponse)
def update_admin_upi_settings(
    payload: schemas.UpiSettingsUpdate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    clean_vpa = (payload.upiVpa or "").strip()
    clean_payee = " ".join((payload.upiPayeeName or "").split())
    lock_amount = bool(payload.lockAmountInQr)

    if "@" not in clean_vpa or " " in clean_vpa or len(clean_vpa) < 5:
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid UPI ID (example: yourname@okaxis, number@ybl, or name@federal)."
        )
    if not clean_payee:
        raise HTTPException(status_code=400, detail="Payee name cannot be empty.")

    updates = [
        ("upi_vpa", clean_vpa),
        ("upi_payee_name", clean_payee),
        ("upi_lock_amount", "true" if lock_amount else "false"),
    ]

    for key, val in updates:
        setting = db.query(models.StoreSetting).filter(models.StoreSetting.key == key).first()
        if not setting:
            db.add(models.StoreSetting(key=key, value=val))
        else:
            setting.value = val

    db.commit()
    return {
        "upiVpa": clean_vpa,
        "upiPayeeName": clean_payee,
        "lockAmountInQr": lock_amount,
        "upiConfigured": clean_vpa.lower() != "ammajifashions@upi",
        "source": "database"
    }

# --- Stock Photo Search (Pixabay Free API) ---
def _get_pixabay_api_key(db: Session) -> str:
    row = db.query(models.StoreSetting).filter(models.StoreSetting.key == "pixabay_api_key").first()
    if row and (row.value or "").strip():
        return row.value.strip()
    return (settings.PIXABAY_API_KEY or "").strip()

@router.get("/stock-api-key")
def get_stock_api_key_status(
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    return {
        "configured": bool(_get_pixabay_api_key(db)),
        "provider": "pixabay"
    }

@router.put("/stock-api-key")
def save_stock_api_key(
    payload: schemas.StockApiKeyUpdate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    clean_key = (payload.apiKey or "").strip()
    if len(clean_key) < 10:
        raise HTTPException(status_code=400, detail="Please enter a valid Pixabay API key.")

    row = db.query(models.StoreSetting).filter(models.StoreSetting.key == "pixabay_api_key").first()
    if not row:
        db.add(models.StoreSetting(key="pixabay_api_key", value=clean_key))
    else:
        row.value = clean_key
    db.commit()
    return {"configured": True, "provider": "pixabay"}

@router.get("/stock-search")
def search_stock_photos(
    query: str = Query(..., min_length=2),
    per_page: int = Query(12, ge=3, le=50),
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    api_key = _get_pixabay_api_key(db)
    if not api_key:
        raise HTTPException(
            status_code=400,
            detail="Pixabay API key is not configured yet. Log in at https://pixabay.com/api/docs/ to view your free key and save it above."
        )

    params = urllib.parse.urlencode({
        "key": api_key,
        "q": query.strip(),
        "image_type": "photo",
        "category": "fashion",
        "safesearch": "true",
        "per_page": per_page,
    })
    url = f"https://pixabay.com/api/?{params}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "AmmajiFashions/1.0"}
    )

    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code in (400, 401, 403):
            raise HTTPException(status_code=400, detail="Pixabay rejected the API key. Please check that your Pixabay API key is valid.")
        if e.code == 429:
            raise HTTPException(status_code=429, detail="Pixabay rate limit reached. Please wait a minute and try again.")
        raise HTTPException(status_code=502, detail=f"Pixabay API returned HTTP {e.code}.")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Could not connect to Pixabay API: {e}")

    photos = []
    for item in data.get("hits", []):
        img_url = item.get("largeImageURL") or item.get("webformatURL")
        thumb_url = item.get("webformatURL") or item.get("previewURL") or img_url
        if img_url:
            photos.append({
                "id": item.get("id"),
                "url": img_url,
                "thumbnail": thumb_url,
                "photographer": item.get("user") or "Pixabay",
                "alt": item.get("tags") or query.strip()
            })

    return {
        "query": query.strip(),
        "totalResults": data.get("totalHits", len(photos)),
        "photos": photos
    }

# --- Storefront Add-ons & Capacity Notice (Admin Configured) ---
@router.get("/storefront-config", response_model=schemas.StorefrontConfigResponse)
def get_admin_storefront_config(
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    return get_storefront_config(db)

@router.put("/storefront-config", response_model=schemas.StorefrontConfigResponse)
def update_admin_storefront_config(
    payload: schemas.StorefrontConfigUpdate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    cfg = save_storefront_config(
        db,
        addons=payload.addons,
        capacity_notice=payload.capacityNotice,
        studio_config=payload.studioConfig,
    )
    notify_storefront("settings")
    return cfg

# --- Balance Payment Verification & Alteration Management ---
@router.put("/orders/{id}/verify-balance", response_model=schemas.OrderResponse)
def verify_balance_payment(
    id: int,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    order = db.query(models.Order).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.orderStatus == "CANCELLED":
        raise HTTPException(status_code=400, detail="Cannot verify balance payment for a cancelled order.")

    bal_amt = float(order.balanceAmount or 0.0)
    order.balancePaymentStatus = "PAID"
    order.paidAmount = float(order.amount or 0.0)
    order.balanceAmount = 0.0
    order.balancePaidAt = datetime.utcnow()
    if order.paymentStatus != "SUCCESS":
        order.paymentStatus = "SUCCESS"

    if order.balanceTransactionNumber:
        pay_row = db.query(models.Payment).filter(
            models.Payment.orderId == order.id,
            models.Payment.paymentReference == order.balanceTransactionNumber
        ).first()
        if pay_row:
            pay_row.status = "SUCCESS"
            pay_row.verifiedBy = admin.email
            pay_row.verifiedAt = datetime.utcnow()

    history = models.OrderStatusHistory(
        orderId=order.id,
        status=order.orderStatus,
        comment=f"Remaining balance ₹{round(bal_amt)} verified & confirmed by admin (UTR: {order.balanceTransactionNumber or 'N/A'}). Order is now 100% paid.",
        updatedBy="Admin"
    )
    db.add(history)
    db.commit()
    notify_storefront("orders")
    return get_order_query(db).filter(models.Order.id == id).first()

@router.put("/orders/{id}/reject-balance", response_model=schemas.OrderResponse)
def reject_balance_payment(
    id: int,
    reason: str = Query("Balance UTR reference not found in bank statement"),
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    order = db.query(models.Order).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    order.balancePaymentStatus = "REJECTED"
    if order.balanceTransactionNumber:
        pay_row = db.query(models.Payment).filter(
            models.Payment.orderId == order.id,
            models.Payment.paymentReference == order.balanceTransactionNumber
        ).first()
        if pay_row:
            pay_row.status = "REJECTED"
            pay_row.rejectionReason = reason
            pay_row.verifiedBy = admin.email
            pay_row.verifiedAt = datetime.utcnow()

    history = models.OrderStatusHistory(
        orderId=order.id,
        status=order.orderStatus,
        comment=f"Balance payment UTR rejected: {reason}. Please re-submit a valid UTR.",
        updatedBy="Admin"
    )
    db.add(history)
    db.commit()
    notify_storefront("orders")
    return get_order_query(db).filter(models.Order.id == id).first()

@router.put("/orders/{id}/alteration-status", response_model=schemas.OrderResponse)
def update_alteration_status(
    id: int,
    payload: schemas.AlterationStatusUpdate,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    order = db.query(models.Order).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    next_st = (payload.status or "").strip().upper()
    if next_st not in ("REQUESTED", "IN_PROGRESS", "COMPLETED"):
        raise HTTPException(status_code=400, detail="Invalid alteration status.")

    order.alterationStatus = next_st
    note = (payload.comment or "").strip()
    label = "Alteration Completed" if next_st == "COMPLETED" else ("Alteration In Progress" if next_st == "IN_PROGRESS" else "Alteration Requested")
    history = models.OrderStatusHistory(
        orderId=order.id,
        status=order.orderStatus,
        comment=note or f"{label} ({order.alterationIssue or 'Fit adjustment'}) updated by admin.",
        updatedBy="Admin"
    )
    db.add(history)
    db.commit()
    notify_storefront("orders")
    return get_order_query(db).filter(models.Order.id == id).first()
