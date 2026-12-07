import io
import re
import base64
import urllib.parse
from typing import Optional
import qrcode
from sqlalchemy.orm import Session
from app.config import settings
from app import models

def get_effective_upi_config(db: Optional[Session] = None) -> tuple[str, str, str]:
    """
    Returns (upi_vpa, upi_payee_name, source), checking admin-saved database
    settings first and falling back to environment config.
    """
    vpa = settings.UPI_VPA.strip()
    payee = settings.UPI_PAYEE_NAME.strip()
    source = "env"

    if db is not None:
        rows = (
            db.query(models.StoreSetting)
            .filter(models.StoreSetting.key.in_(["upi_vpa", "upi_payee_name"]))
            .all()
        )
        mapping = {row.key: (row.value or "").strip() for row in rows}
        if mapping.get("upi_vpa"):
            vpa = mapping["upi_vpa"]
            source = "database"
        if mapping.get("upi_payee_name"):
            payee = mapping["upi_payee_name"]
            source = "database"

    return vpa, payee, source

def get_effective_bank_config(db: Optional[Session] = None) -> dict:
    """
    Returns effective bank account details, checking admin-saved database
    settings first and falling back to environment config.
    """
    bank = {
        "bankName": settings.BANK_NAME.strip(),
        "accountNumber": settings.BANK_ACCOUNT_NO.strip(),
        "ifsc": settings.BANK_IFSC.strip().upper(),
        "branch": settings.BANK_BRANCH.strip(),
    }
    if db is not None:
        rows = (
            db.query(models.StoreSetting)
            .filter(models.StoreSetting.key.in_(["bank_name", "bank_account_no", "bank_ifsc", "bank_branch"]))
            .all()
        )
        mapping = {row.key: (row.value or "").strip() for row in rows}
        if mapping.get("bank_name"):
            bank["bankName"] = mapping["bank_name"]
        if mapping.get("bank_account_no"):
            bank["accountNumber"] = mapping["bank_account_no"]
        if mapping.get("bank_ifsc"):
            bank["ifsc"] = mapping["bank_ifsc"].upper()
        if mapping.get("bank_branch"):
            bank["branch"] = mapping["bank_branch"]
    return bank

def generate_upi_payment_info(
    amount: float,
    order_number: str,
    upi_vpa: Optional[str] = None,
    payee_name: Optional[str] = None,
    bank_details: Optional[dict] = None
) -> dict:
    # Sanitize payee name: remove '&' and special symbols to prevent QR URL corruption in UPI scanner apps
    raw_payee = payee_name or settings.UPI_PAYEE_NAME
    safe_payee = re.sub(r'[^a-zA-Z0-9 ]', ' ', raw_payee)
    safe_payee = ' '.join(safe_payee.split()) or "Ammaji Fashions" # normalize whitespace
    encoded_payee = urllib.parse.quote(safe_payee)
    
    # Simple alphanumeric note for maximum scanner compatibility
    safe_note = re.sub(r'[^a-zA-Z0-9-]', '', f"Order-{order_number}")
    encoded_note = urllib.parse.quote(safe_note)
    
    # NPCI standard UPI URI format
    clean_vpa = (upi_vpa or settings.UPI_VPA).strip()
    upi_str = f"upi://pay?pa={clean_vpa}&pn={encoded_payee}&am={amount:.2f}&cu=INR&tn={encoded_note}"

    # Generate high resolution QR code with optimal error correction
    qr = qrcode.QRCode(
        version=None, # auto-select optimal version
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=3,
    )
    qr.add_data(upi_str)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#111111", back_color="#ffffff")

    buffered = io.BytesIO()
    img.save(buffered, format="PNG")
    img_b64 = base64.b64encode(buffered.getvalue()).decode("utf-8")
    data_uri = f"data:image/png;base64,{img_b64}"

    effective_bank = {
        "bankName": (bank_details or {}).get("bankName") or settings.BANK_NAME.strip(),
        "accountNumber": (bank_details or {}).get("accountNumber") or settings.BANK_ACCOUNT_NO.strip(),
        "ifsc": ((bank_details or {}).get("ifsc") or settings.BANK_IFSC.strip()).upper(),
        "branch": (bank_details or {}).get("branch") or settings.BANK_BRANCH.strip(),
        "accountHolder": safe_payee,
    }

    return {
        "upiString": upi_str,
        "qrCodeDataUrl": data_uri,
        "vpa": clean_vpa,
        "payeeName": safe_payee,
        "amount": amount,
        "orderNumber": order_number,
        "bankDetails": effective_bank
    }
