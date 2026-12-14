from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas
from app.security import get_current_user, get_optional_current_user

router = APIRouter(prefix="/api/users/me/measurements", tags=["measurements"])

@router.get("", response_model=Optional[schemas.UserMeasurementSchema])
def get_measurements(
    current_user: Optional[models.User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    if not current_user:
        return None
    measurement = db.query(models.UserMeasurement).filter(models.UserMeasurement.userId == current_user.id).first()
    if measurement:
        return measurement

    # Fallback: if no profile measurement row exists yet, read latest order's custom measurements
    latest_order = (
        db.query(models.Order)
        .filter(
            models.Order.userId == current_user.id,
            models.Order.measurementType == "CUSTOM"
        )
        .order_by(models.Order.id.desc())
        .first()
    )
    if latest_order and latest_order.measurement:
        m = latest_order.measurement
        return schemas.UserMeasurementSchema(
            userId=current_user.id,
            bust=m.bust,
            waist=m.waist,
            shoulder=m.shoulder,
            blouseLength=m.blouseLength,
            sleeveLength=m.sleeveLength,
            armhole=m.armhole,
            frontNeck=m.frontNeck,
            backNeck=m.backNeck,
            otherMeasurements=m.otherMeasurements
        )
    return None

@router.post("", response_model=schemas.UserMeasurementSchema)
def save_measurements(
    data: schemas.UserMeasurementSchema,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    existing = db.query(models.UserMeasurement).filter(models.UserMeasurement.userId == current_user.id).first()
    if not existing:
        existing = models.UserMeasurement(userId=current_user.id)
        db.add(existing)

    existing.bust = data.bust
    existing.waist = data.waist
    existing.shoulder = data.shoulder
    existing.blouseLength = data.blouseLength
    existing.sleeveLength = data.sleeveLength
    existing.armhole = data.armhole
    existing.frontNeck = data.frontNeck
    existing.backNeck = data.backNeck
    existing.otherMeasurements = data.otherMeasurements

    db.commit()
    db.refresh(existing)
    return existing
