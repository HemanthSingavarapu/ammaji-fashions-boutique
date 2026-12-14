from typing import List
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas
from app.security import get_current_user

router = APIRouter(prefix="/api/users/me/addresses", tags=["addresses"])


def _sync_default_to_user_profile(user: models.User, addr: models.UserAddress):
    """Keep legacy User.address / city / state / pincode synced with default address."""
    combined = ", ".join([p for p in [addr.houseNo, addr.street] if p and p.strip()])
    if combined:
        user.address = combined
    if addr.city:
        user.city = addr.city
    if addr.state:
        user.state = addr.state
    if addr.pincode:
        user.pincode = addr.pincode


def _seed_initial_address_if_empty(user: models.User, db: Session) -> List[models.UserAddress]:
    existing = (
        db.query(models.UserAddress)
        .filter(models.UserAddress.userId == user.id)
        .order_by(models.UserAddress.isDefault.desc(), models.UserAddress.id.desc())
        .all()
    )
    if existing:
        return existing

    if (user.address and user.address.strip()) or (user.pincode and user.pincode.strip()):
        raw_addr = (user.address or "").strip()
        house_no = ""
        street = raw_addr
        if "," in raw_addr:
            parts = raw_addr.split(",", 1)
            house_no = parts[0].strip()
            street = parts[1].strip()
        initial = models.UserAddress(
            userId=user.id,
            label="",
            name=(user.name or "Customer").strip(),
            mobile=(user.mobile or "").strip(),
            houseNo=house_no,
            street=street,
            city=(user.city or "").strip(),
            state=(user.state or "").strip(),
            pincode=(user.pincode or "").strip(),
            isDefault=True,
        )
        db.add(initial)
        db.commit()
        db.refresh(initial)
        return [initial]

    return []


@router.get("", response_model=List[schemas.UserAddressResponse])
def get_my_addresses(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _seed_initial_address_if_empty(current_user, db)


@router.post("", response_model=schemas.UserAddressResponse)
def create_my_address(
    data: schemas.UserAddressCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    name_clean = (data.name or "").strip()
    mobile_clean = (data.mobile or "").strip()
    pin_clean = (data.pincode or "").strip()
    if not name_clean:
        raise HTTPException(status_code=400, detail="Recipient name is required.")
    if not mobile_clean or len("".join(c for c in mobile_clean if c.isdigit())) < 10:
        raise HTTPException(status_code=400, detail="Valid 10-digit mobile number is required.")
    if not pin_clean or len("".join(c for c in pin_clean if c.isdigit())) != 6:
        raise HTTPException(status_code=400, detail="Valid 6-digit PIN code is required.")

    existing_count = db.query(models.UserAddress).filter(models.UserAddress.userId == current_user.id).count()
    make_default = bool(data.isDefault) or existing_count == 0

    if make_default:
        db.query(models.UserAddress).filter(models.UserAddress.userId == current_user.id).update({"isDefault": False})

    new_addr = models.UserAddress(
        userId=current_user.id,
        label=(data.label or "").strip(),
        name=name_clean,
        mobile=mobile_clean,
        houseNo=(data.houseNo or "").strip(),
        street=(data.street or "").strip(),
        city=(data.city or "").strip(),
        state=(data.state or "").strip(),
        pincode=pin_clean,
        isDefault=make_default,
    )
    db.add(new_addr)
    if make_default:
        _sync_default_to_user_profile(current_user, new_addr)
    db.commit()
    db.refresh(new_addr)
    return new_addr


@router.put("/{address_id}", response_model=schemas.UserAddressResponse)
def update_my_address(
    address_id: int,
    data: schemas.UserAddressUpdate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    addr = (
        db.query(models.UserAddress)
        .filter(models.UserAddress.id == address_id, models.UserAddress.userId == current_user.id)
        .first()
    )
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found.")

    if data.label is not None:
        addr.label = data.label.strip()
    if data.name is not None:
        if not data.name.strip():
            raise HTTPException(status_code=400, detail="Recipient name is required.")
        addr.name = data.name.strip()
    if data.mobile is not None:
        if len("".join(c for c in data.mobile if c.isdigit())) < 10:
            raise HTTPException(status_code=400, detail="Valid 10-digit mobile number is required.")
        addr.mobile = data.mobile.strip()
    if data.houseNo is not None:
        addr.houseNo = data.houseNo.strip()
    if data.street is not None:
        addr.street = data.street.strip()
    if data.city is not None:
        addr.city = data.city.strip()
    if data.state is not None:
        addr.state = data.state.strip()
    if data.pincode is not None:
        if len("".join(c for c in data.pincode if c.isdigit())) != 6:
            raise HTTPException(status_code=400, detail="Valid 6-digit PIN code is required.")
        addr.pincode = data.pincode.strip()

    if data.isDefault is True:
        db.query(models.UserAddress).filter(models.UserAddress.userId == current_user.id).update({"isDefault": False})
        addr.isDefault = True

    if addr.isDefault:
        _sync_default_to_user_profile(current_user, addr)

    db.commit()
    db.refresh(addr)
    return addr


@router.put("/{address_id}/default", response_model=schemas.UserAddressResponse)
def set_default_address(
    address_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    addr = (
        db.query(models.UserAddress)
        .filter(models.UserAddress.id == address_id, models.UserAddress.userId == current_user.id)
        .first()
    )
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found.")

    db.query(models.UserAddress).filter(models.UserAddress.userId == current_user.id).update({"isDefault": False})
    addr.isDefault = True
    _sync_default_to_user_profile(current_user, addr)
    db.commit()
    db.refresh(addr)
    return addr


@router.delete("/{address_id}")
def delete_my_address(
    address_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    addr = (
        db.query(models.UserAddress)
        .filter(models.UserAddress.id == address_id, models.UserAddress.userId == current_user.id)
        .first()
    )
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found.")

    was_default = addr.isDefault
    db.delete(addr)
    db.commit()

    replacement = (
        db.query(models.UserAddress)
        .filter(models.UserAddress.userId == current_user.id)
        .order_by(models.UserAddress.isDefault.desc(), models.UserAddress.id.desc())
        .first()
    )
    if replacement:
        if was_default or not replacement.isDefault:
            replacement.isDefault = True
        _sync_default_to_user_profile(current_user, replacement)
        db.commit()
    else:
        # Clear legacy profile address fields so deleted last address is not re-seeded
        current_user.address = ""
        current_user.city = ""
        current_user.state = ""
        current_user.pincode = ""
        db.commit()

    return Response(status_code=status.HTTP_200_OK)
