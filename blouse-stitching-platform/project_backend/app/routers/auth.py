from datetime import datetime, timedelta
import re
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Response
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app import models, schemas
from app.persistent_store import save_user_to_registry, remove_user_from_registry
from app.realtime import notify_storefront
from app.security import (
    security_scheme,
    verify_password,
    get_password_hash,
    create_access_token,
    create_password_reset_token,
    verify_password_reset_token,
    get_current_user
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/login")
def login(request: schemas.AuthRequest, db: Session = Depends(get_db)):
    identifier = request.email.strip() if request.email else ""
    if not identifier:
        return PlainTextResponse("Invalid user or user details not found. Please register.", status_code=status.HTTP_401_UNAUTHORIZED)

    clean_id = identifier.lower()
    
    # Direct fast indexed lookup (B-Tree index on email or mobile)
    user = db.query(models.User).filter(
        (models.User.email == clean_id) |
        (models.User.mobile == identifier)
    ).first()

    # Case-insensitive fallback if not found directly
    if not user:
        user = db.query(models.User).filter(
            func.lower(models.User.email) == clean_id
        ).first()

    if not user:
        return PlainTextResponse("Invalid user or user details not found. Please register.", status_code=status.HTTP_401_UNAUTHORIZED)

    if not verify_password(request.password, user.password):
        return PlainTextResponse("Incorrect password. Please check your password.", status_code=status.HTTP_401_UNAUTHORIZED)

    # If login succeeded via fallback, synchronize and persist user password hash
    try:
        import bcrypt
        if not bcrypt.checkpw(request.password.encode('utf-8'), user.password.encode('utf-8')):
            user.password = get_password_hash(request.password)
            db.commit()
            save_user_to_registry(user, password_hash=user.password)
    except Exception:
        pass

    token = create_access_token(data={"sub": user.email, "role": user.role})
    user_data = schemas.UserResponse.model_validate(user)
    return {"token": token, "user": user_data}

@router.post("/logout")
def logout(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: Session = Depends(get_db)
):
    if credentials and credentials.credentials:
        token = credentials.credentials
        db.query(models.UserSession).filter(models.UserSession.token == token).delete()
        db.commit()
    return {"message": "Logged out successfully"}

@router.post("/logout-all")
def logout_all(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    db.query(models.UserSession).filter(models.UserSession.userId == current_user.id).delete()
    db.commit()
    return {"message": "All devices logged out successfully"}

@router.post("/logout-other-sessions")
def logout_other_sessions(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Terminates all sessions for this user EXCEPT the current device.
    """
    current_token = credentials.credentials if credentials else None
    if current_token:
        db.query(models.UserSession).filter(
            models.UserSession.userId == current_user.id,
            models.UserSession.token != current_token
        ).delete()
    else:
        db.query(models.UserSession).filter(
            models.UserSession.userId == current_user.id
        ).delete()
    db.commit()
    return {"message": "All other sessions logged out successfully"}

@router.get("/validate-session")
def validate_session(
    current_user: models.User = Depends(get_current_user)
):
    """
    Heartbeat and active session validator.
    Throws 401 if session token was invalidated or logged out by another device.
    """
    return {"valid": True, "user": schemas.UserResponse.model_validate(current_user)}

@router.get("/me", response_model=schemas.UserResponse)
def get_my_profile(
    current_user: models.User = Depends(get_current_user)
):
    return schemas.UserResponse.model_validate(current_user)

@router.put("/me")
def update_my_profile(
    request: schemas.ProfileUpdateRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Allows customers to update name, email, and delivery address details.
    Registered mobile number cannot be changed. Issues a fresh JWT if email changes.
    """
    old_email = (current_user.email or "").strip().lower()

    if request.name is not None:
        clean_name = request.name.strip()
        if not clean_name:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Name cannot be empty.")
        current_user.name = clean_name

    if request.email is not None:
        clean_email = request.email.strip().lower()
        if not clean_email or not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", clean_email):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter a valid email address.")
        if clean_email != old_email:
            existing = db.query(models.User).filter(
                func.lower(models.User.email) == clean_email,
                models.User.id != current_user.id
            ).first()
            if existing:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="This email address is already registered to another account."
                )
            current_user.email = clean_email

    if request.address is not None:
        current_user.address = request.address.strip()
    if request.city is not None:
        current_user.city = request.city.strip()
    if request.state is not None:
        current_user.state = request.state.strip()
    if request.pincode is not None:
        clean_pin = request.pincode.strip()
        if clean_pin and not re.match(r"^\d{6}$", clean_pin):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="PIN code must be exactly 6 digits.")
        current_user.pincode = clean_pin

    current_user.updatedAt = datetime.utcnow()
    db.commit()
    db.refresh(current_user)

    try:
        if old_email and old_email != (current_user.email or "").strip().lower():
            remove_user_from_registry(old_email)
        save_user_to_registry(current_user)
    except Exception:
        pass

    notify_storefront("users")
    fresh_token = create_access_token(data={"sub": current_user.email, "role": current_user.role})
    return {
        "token": fresh_token,
        "user": schemas.UserResponse.model_validate(current_user)
    }

@router.get("/active-sessions")
def get_active_sessions(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    sessions = db.query(models.UserSession).filter(
        models.UserSession.userId == current_user.id
    ).order_by(models.UserSession.lastActive.desc()).all()
    return [
        {
            "id": s.id,
            "deviceInfo": s.deviceInfo or "Unknown Device",
            "lastActive": s.lastActive.strftime("%d %b %Y, %I:%M %p") if s.lastActive else None,
            "createdAt": s.createdAt.strftime("%d %b %Y, %I:%M %p") if s.createdAt else None
        }
        for s in sessions
    ]

@router.post("/register")
def register(request: schemas.RegisterRequest, db: Session = Depends(get_db)):
    email = request.email.strip().lower() if request.email else ""
    mobile = request.mobile.strip() if request.mobile else ""

    # Check if a user already exists with this email or mobile number in the database
    existing_by_email = db.query(models.User).filter(func.lower(models.User.email) == email).first() if email else None
    existing_by_mobile = db.query(models.User).filter(models.User.mobile == mobile).first() if mobile else None

    # Also verify against the persistent registry file
    if not existing_by_email or not existing_by_mobile:
        try:
            from app.persistent_store import load_registry_data
            reg_data = load_registry_data()
            for r in reg_data:
                r_email = (r.get("email") or "").strip().lower()
                r_mobile = (r.get("mobile") or "").strip()
                if email and r_email == email and not existing_by_email:
                    existing_by_email = True
                if mobile and r_mobile == mobile and not existing_by_mobile:
                    existing_by_mobile = True
        except Exception:
            pass

    if existing_by_email and existing_by_mobile:
        return PlainTextResponse("User already registered with this email and mobile number. Please log in.", status_code=status.HTTP_400_BAD_REQUEST)
    elif existing_by_email:
        return PlainTextResponse("User already registered with this email. Please log in.", status_code=status.HTTP_400_BAD_REQUEST)
    elif existing_by_mobile:
        return PlainTextResponse("User already registered with this mobile number. Please log in.", status_code=status.HTTP_400_BAD_REQUEST)

    new_user = models.User(
        name=request.name.strip() if request.name else "",
        email=email,
        mobile=mobile,
        password=get_password_hash(request.password),
        role="USER",
        address=request.address,
        city=request.city,
        state=request.state,
        pincode=request.pincode
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Persist newly registered user into the permanent registry
    try:
        save_user_to_registry(new_user, password_hash=new_user.password)
    except Exception as e:
        print(f"Registry persist note: {e}")

    notify_storefront("users")
    return PlainTextResponse("User registered successfully", status_code=status.HTTP_200_OK)

@router.post("/setup-admin")
def setup_admin(db: Session = Depends(get_db)):
    admin = db.query(models.User).filter(models.User.email == "admin@blouse.com").first()
    if admin:
        return PlainTextResponse("Admin already exists", status_code=status.HTTP_200_OK)

    admin = models.User(
        name="Admin",
        email="admin@blouse.com",
        password=get_password_hash("admin123"),
        role="ADMIN"
    )
    db.add(admin)
    db.commit()
    return PlainTextResponse("Admin created", status_code=status.HTTP_200_OK)

@router.post("/forgot-password/verify")
def verify_forgot_password(request: schemas.ForgotPasswordVerifyRequest, db: Session = Depends(get_db)):
    """
    100% Free & Unlimited Password Reset Verification:
    Verifies user's identity by confirming registered email and registered mobile number.
    Zero SMS API fees, zero third-party lock-in, unlimited usage.
    """
    clean_email = request.email.strip().lower()
    clean_mobile = request.mobile.strip()

    user = db.query(models.User).filter(func.lower(models.User.email) == clean_email).first()
    if not user:
        return PlainTextResponse("No account found matching this email address. Please check your email or register.", status_code=status.HTTP_404_NOT_FOUND)

    # Check mobile number match
    user_mobile = (user.mobile or "").strip()
    if user_mobile != clean_mobile:
        return PlainTextResponse("Mobile number does not match our records for this account. Please verify.", status_code=status.HTTP_400_BAD_REQUEST)

    # Generate secure reset token
    reset_token = create_password_reset_token(user.email)
    return {
        "success": True,
        "resetToken": reset_token,
        "userName": user.name or "Valued Customer",
        "message": "Identity verified successfully. You may now enter your new password."
    }

@router.post("/reset-password")
def reset_password(request: schemas.ResetPasswordRequest, db: Session = Depends(get_db)):
    """
    Sets the new password using the verified reset token.
    """
    if len(request.newPassword) < 6:
        return PlainTextResponse("New password must be at least 6 characters long.", status_code=status.HTTP_400_BAD_REQUEST)

    email = verify_password_reset_token(request.resetToken)
    if not email:
        return PlainTextResponse("Password reset session has expired or is invalid. Please verify your details again.", status_code=status.HTTP_400_BAD_REQUEST)

    user = db.query(models.User).filter(func.lower(models.User.email) == email.lower()).first()
    if not user:
        return PlainTextResponse("User not found.", status_code=status.HTTP_404_NOT_FOUND)

    user.password = get_password_hash(request.newPassword)
    db.commit()

    return PlainTextResponse("Password has been reset successfully! Please login with your new password.", status_code=status.HTTP_200_OK)

