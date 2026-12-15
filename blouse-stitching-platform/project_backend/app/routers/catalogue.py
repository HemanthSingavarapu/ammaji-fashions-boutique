from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app import models, schemas
from app.realtime import storefront_event_stream, get_sync_state
from app.storefront_config import get_storefront_config

router = APIRouter(prefix="/api", tags=["catalogue"])

@router.get("/categories", response_model=List[schemas.CategoryResponse])
def get_categories(db: Session = Depends(get_db)):
    return db.query(models.Category).filter(models.Category.active == True).order_by(models.Category.name.asc()).all()

@router.get("/categories/{id}", response_model=schemas.CategoryResponse)
def get_category(id: int, db: Session = Depends(get_db)):
    cat = db.query(models.Category).filter(models.Category.id == id).first()
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
    return cat

@router.get("/designs", response_model=List[schemas.DesignResponse])
def get_designs(db: Session = Depends(get_db)):
    return db.query(models.Design).options(joinedload(models.Design.category)).filter(models.Design.active == True).order_by(models.Design.createdAt.desc()).all()

@router.get("/designs/featured", response_model=List[schemas.DesignResponse])
def get_featured_designs(db: Session = Depends(get_db)):
    return db.query(models.Design).options(joinedload(models.Design.category)).filter(
        models.Design.active == True,
        models.Design.featured == True
    ).order_by(models.Design.createdAt.desc()).all()

@router.get("/designs/category/{category_id}", response_model=List[schemas.DesignResponse])
def get_designs_by_category(category_id: int, db: Session = Depends(get_db)):
    return db.query(models.Design).options(joinedload(models.Design.category)).filter(
        models.Design.categoryId == category_id,
        models.Design.active == True
    ).order_by(models.Design.createdAt.desc()).all()

@router.get("/designs/{id}", response_model=schemas.DesignResponse)
def get_design(id: int, db: Session = Depends(get_db)):
    design = db.query(models.Design).options(joinedload(models.Design.category)).filter(models.Design.id == id).first()
    if not design:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Design not found")
    return design

@router.get("/carousel", response_model=List[schemas.CarouselSlideResponse])
def get_carousel_slides(db: Session = Depends(get_db)):
    return (
        db.query(models.CarouselSlide)
        .filter(models.CarouselSlide.active == True)
        .order_by(models.CarouselSlide.displayOrder.asc(), models.CarouselSlide.id.asc())
        .all()
    )

@router.get("/storefront-config", response_model=schemas.StorefrontConfigResponse)
def get_public_storefront_config(db: Session = Depends(get_db)):
    cfg = get_storefront_config(db)
    raw_studio = cfg.get("studioConfig") or {}
    public_studio = {
        "basePrice": raw_studio.get("basePrice", 1200.0),
        "paddingPrice": raw_studio.get("paddingPrice", 250.0),
        "pipingPrice": raw_studio.get("pipingPrice", 150.0),
        "frontNeckOptions": [o for o in raw_studio.get("frontNeckOptions", []) if o.get("active", True)],
        "backDesignOptions": [o for o in raw_studio.get("backDesignOptions", []) if o.get("active", True)],
        "sleeveOptions": [o for o in raw_studio.get("sleeveOptions", []) if o.get("active", True)],
        "fabricOptions": [o for o in raw_studio.get("fabricOptions", []) if o.get("active", True)],
        "extraRequirements": [o for o in raw_studio.get("extraRequirements", []) if o.get("active", True)],
    }
    return {
        "addons": [a for a in cfg["addons"] if a.get("active", True)],
        "capacityNotice": cfg["capacityNotice"],
        "studioConfig": public_studio,
    }

@router.get("/sync-version")
def sync_version():
    return get_sync_state()

@router.get("/events")
async def storefront_events():
    return StreamingResponse(
        storefront_event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
