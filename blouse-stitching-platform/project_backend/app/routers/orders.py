import re
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session, joinedload, selectinload

from app.database import get_db
from app import models, schemas
from app.security import get_current_user, get_optional_current_user
from app.pdf_service import generate_invoice_pdf, generate_job_card_pdf
from app.realtime import notify_storefront
from app.storefront_config import get_storefront_config

router = APIRouter(prefix="/api/orders", tags=["orders"])

def get_order_query(db: Session):
    return db.query(models.Order).options(
        joinedload(models.Order.user),
        joinedload(models.Order.design).joinedload(models.Design.category),
        joinedload(models.Order.measurement),
        selectinload(models.Order.statusHistory)
    )

@router.post("", response_model=schemas.OrderResponse)
def create_order(
    request: schemas.OrderRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    date_str = datetime.now().strftime("%Y%m%d")
    base_count = db.query(models.Order).count() + 1
    order_number = f"BL{date_str}{base_count:04d}"
    while db.query(models.Order).filter(models.Order.orderNumber == order_number).first():
        base_count += 1
        order_number = f"BL{date_str}{base_count:04d}"

    base_price = 0.0
    design = None
    if request.designId:
        design = db.query(models.Design).filter(models.Design.id == request.designId).first()
        if not design:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Design not found")
        base_price = design.price

    # Server-side tamper protection: total_amount cannot be less than catalog base price + active addons
    addon_total = 0.0
    addon_names = []
    if request.selectedAddonIds:
        cfg = get_storefront_config(db)
        addon_map = {a["id"]: a for a in cfg.get("addons", []) if a.get("active", True)}
        for aid in request.selectedAddonIds:
            addon_obj = addon_map.get(aid)
            if addon_obj:
                addon_total += float(addon_obj.get("price") or 0.0)
                addon_names.append(f"{addon_obj['name']} (+₹{round(addon_obj['price'])})")

    min_expected = base_price + addon_total
    if request.amount is not None and request.amount >= min_expected:
        total_amount = float(request.amount)
    else:
        total_amount = float(min_expected)

    # Strict server-side breakdown calculation
    effective_payment_type = request.paymentType if request.paymentType in ["ADVANCE_20", "FULL"] else "ADVANCE_20"
    if effective_payment_type == "ADVANCE_20":
        expected_paid = round(total_amount * 0.20)
        expected_balance = total_amount - expected_paid
    else:
        expected_paid = total_amount
        expected_balance = 0.0

    m_type = request.measurementType or "CUSTOM"
    s_notes = request.sampleBlouseNotes or ""

    special_inst = request.specialInstructions or ""
    if addon_names and "ADD-ONS REQUESTED:" not in special_inst:
        special_inst = f"ADD-ONS REQUESTED: {', '.join(addon_names)}\n{special_inst}".strip()
    if m_type == "SAMPLE_BLOUSE":
        sample_tag = "[FITTING METHOD: SAMPLE BLOUSE SENT BY CUSTOMER]"
        if s_notes:
            sample_tag += f" Notes on sample: {s_notes}"
        if sample_tag not in special_inst:
            special_inst = f"{sample_tag}\n{special_inst}".strip()

    new_order = models.Order(
        orderNumber=order_number,
        userId=current_user.id,
        designId=request.designId,
        customDesignName=request.customDesignName,
        customDesignDetails=request.customDesignDetails,
        amount=total_amount,
        paymentType=effective_payment_type,
        paidAmount=expected_paid,
        balanceAmount=expected_balance,
        transactionNumber=None, # Cannot be self-asserted as completed at order creation
        courierOption=request.courierOption,
        paymentStatus="PENDING",
        orderStatus="ORDER_PLACED",
        recipientName=(request.recipientName or current_user.name or "").strip() or None,
        recipientMobile=(request.recipientMobile or current_user.mobile or "").strip() or None,
        deliveryAddress=request.deliveryAddress,
        specialInstructions=special_inst,
        measurementType=m_type,
        sampleBlouseNotes=s_notes
    )
    db.add(new_order)
    db.commit()
    db.refresh(new_order)

    # Save measurements if provided
    if request.measurement:
        measurement = models.Measurement(
            orderId=new_order.id,
            bust=request.measurement.bust,
            waist=request.measurement.waist,
            shoulder=request.measurement.shoulder,
            blouseLength=request.measurement.blouseLength,
            sleeveLength=request.measurement.sleeveLength,
            armhole=request.measurement.armhole,
            frontNeck=request.measurement.frontNeck,
            backNeck=request.measurement.backNeck,
            otherMeasurements=request.measurement.otherMeasurements
        )
        db.add(measurement)

        # Also sync provided custom measurements back to the customer's saved profile measurements
        if m_type == "CUSTOM":
            user_meas = db.query(models.UserMeasurement).filter(
                models.UserMeasurement.userId == current_user.id
            ).first()
            if not user_meas:
                user_meas = models.UserMeasurement(userId=current_user.id)
                db.add(user_meas)
            for field in (
                "bust",
                "waist",
                "shoulder",
                "blouseLength",
                "sleeveLength",
                "armhole",
                "frontNeck",
                "backNeck",
                "otherMeasurements",
            ):
                val = getattr(request.measurement, field, None)
                if val is not None:
                    setattr(user_meas, field, val)

    # Add initial history
    history = models.OrderStatusHistory(
        orderId=new_order.id,
        status="ORDER_PLACED",
        comment="Order created successfully.",
        updatedBy=current_user.name or "Customer"
    )
    db.add(history)
    db.commit()

    return get_order_query(db).filter(models.Order.id == new_order.id).first()

@router.get("/my-orders", response_model=List[schemas.OrderResponse])
def get_my_orders(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    orders = get_order_query(db).filter(models.Order.userId == current_user.id).order_by(models.Order.createdAt.desc()).all()
    return orders

@router.get("/track/{order_number}", response_model=schemas.OrderResponse)
def track_order(order_number: str, db: Session = Depends(get_db)):
    order = get_order_query(db).filter(models.Order.orderNumber == order_number).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order

@router.get("/{id}", response_model=schemas.OrderResponse)
def get_order(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    order = get_order_query(db).filter(
        models.Order.id == id,
        models.Order.userId == current_user.id
    ).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order

@router.delete("/{id}")
def delete_order(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    order = db.query(models.Order).filter(
        models.Order.id == id,
        models.Order.userId == current_user.id
    ).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if order.paymentStatus == "PENDING" or order.orderStatus == "CANCELLED":
        db.delete(order)
        db.commit()
        return Response(status_code=status.HTTP_200_OK)

    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot delete confirmed order")

@router.post("/{id}/cancel", response_model=schemas.OrderResponse)
def cancel_order(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    order = db.query(models.Order).filter(
        models.Order.id == id,
        models.Order.userId == current_user.id
    ).first()

    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if order.orderStatus in ["ORDER_PLACED", "PAYMENT_CONFIRMED"]:
        order.orderStatus = "CANCELLED"
        had_payment = (order.paymentStatus == "SUCCESS" and (order.paidAmount is None or order.paidAmount > 0))

        refund_amt = order.paidAmount
        if had_payment:
            if refund_amt is None:
                if order.paymentType == "ADVANCE_20":
                    refund_amt = round(order.amount * 0.20)
                else:
                    refund_amt = order.amount
                order.paidAmount = refund_amt
            order.refundStatus = "REFUND_PROCESSING"
            order.refundInitiatedAt = datetime.utcnow()
        else:
            order.refundStatus = None
            order.paidAmount = 0.0

        db.commit()

        comment = "Order cancelled by customer."
        if had_payment:
            comment += f" Refund of ₹{refund_amt if refund_amt is not None else 0} initiated (Expected within 2 business days). Txn: {order.transactionNumber or 'N/A'}"

        history = models.OrderStatusHistory(
            orderId=order.id,
            status="CANCELLED",
            comment=comment,
            updatedBy=current_user.name or "Customer"
        )
        db.add(history)
        db.commit()

        return get_order_query(db).filter(models.Order.id == order.id).first()
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Order cannot be cancelled at this stage.")

@router.post("/{id}/request-alteration", response_model=schemas.OrderResponse)
def request_free_alteration(
    id: int,
    payload: schemas.AlterationRequestCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    order = get_order_query(db).filter(
        models.Order.id == id,
        models.Order.userId == current_user.id
    ).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.orderStatus != "DELIVERED":
        raise HTTPException(status_code=400, detail="Alteration requests are available after order delivery.")
    if order.alterationStatus in ("REQUESTED", "IN_PROGRESS"):
        raise HTTPException(status_code=400, detail="An alteration request is already active for this order.")

    delivered_at = order.updatedAt or order.createdAt
    if order.statusHistory:
        for h in order.statusHistory:
            if h.status == "DELIVERED" and h.createdAt:
                delivered_at = h.createdAt
                break
    if delivered_at and (datetime.utcnow() - delivered_at) > timedelta(days=7):
        raise HTTPException(status_code=400, detail="Free alteration window (7 days after delivery) has expired.")

    issue_clean = (payload.issue or "").strip()
    note_clean = (payload.note or "").strip()
    if not issue_clean:
        raise HTTPException(status_code=400, detail="Please select the alteration issue.")

    order.alterationStatus = "REQUESTED"
    order.alterationIssue = issue_clean
    order.alterationNote = note_clean
    order.alterationRequestedAt = datetime.utcnow()

    history = models.OrderStatusHistory(
        orderId=order.id,
        status="DELIVERED",
        comment=f"Free Alteration Requested: {issue_clean}{f' — {note_clean}' if note_clean else ''}",
        updatedBy=current_user.name or "Customer"
    )
    db.add(history)
    db.commit()
    notify_storefront("orders")
    return get_order_query(db).filter(models.Order.id == order.id).first()

@router.post("/{id}/pay-balance", response_model=schemas.OrderResponse)
def submit_balance_payment_utr(
    id: int,
    payload: schemas.BalanceUtrSubmitRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    order = get_order_query(db).filter(
        models.Order.id == id,
        models.Order.userId == current_user.id
    ).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.orderStatus == "CANCELLED":
        raise HTTPException(status_code=400, detail="Cannot pay balance for a cancelled order.")

    bal_amt = float(order.balanceAmount or 0.0)
    if bal_amt <= 0 or order.balancePaymentStatus == "PAID":
        raise HTTPException(status_code=400, detail="No pending balance due on this order.")

    raw_utr = (payload.utrNumber or "").strip()
    clean_utr = re.sub(r'[^a-zA-Z0-9]', '', raw_utr).upper()
    if not clean_utr or len(clean_utr) < 10 or len(clean_utr) > 22:
        raise HTTPException(
            status_code=400,
            detail="A valid 10–22 character UPI Reference / UTR Number is required."
        )

    dup_payment = db.query(models.Payment).filter(
        models.Payment.paymentReference == clean_utr,
        models.Payment.status.in_(["UNDER_REVIEW", "SUCCESS"])
    ).first()
    if dup_payment or (order.transactionNumber and order.transactionNumber.upper() == clean_utr):
        raise HTTPException(
            status_code=400,
            detail=f"This UTR ({clean_utr}) has already been used. Please enter your new balance payment UTR."
        )

    order.balancePaymentStatus = "UNDER_REVIEW"
    order.balanceTransactionNumber = clean_utr

    pay_row = models.Payment(
        orderId=order.id,
        amount=bal_amt,
        paymentMethod="UPI_BALANCE",
        paymentReference=clean_utr,
        status="UNDER_REVIEW"
    )
    db.add(pay_row)
    history = models.OrderStatusHistory(
        orderId=order.id,
        status=order.orderStatus,
        comment=f"Customer submitted remaining balance payment (₹{round(bal_amt)}) with UTR: {clean_utr}. Awaiting verification.",
        updatedBy=current_user.name or "Customer"
    )
    db.add(history)
    db.commit()
    notify_storefront("orders")
    return get_order_query(db).filter(models.Order.id == order.id).first()

@router.get("/{id}/invoice")
def download_invoice(id: int, db: Session = Depends(get_db)):
    order = get_order_query(db).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    pdf_bytes = generate_invoice_pdf(order)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=Invoice_{order.orderNumber}.pdf"
        }
    )

@router.get("/{id}/job-card")
def download_job_card(id: int, db: Session = Depends(get_db)):
    order = get_order_query(db).filter(models.Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    pdf_bytes = generate_job_card_pdf(order)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=JobCard_{order.orderNumber}.pdf"
        }
    )

