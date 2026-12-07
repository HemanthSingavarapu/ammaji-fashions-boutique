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

def generate_upi_payment_info(
    amount: float,
    order_number: str,
    upi_vpa: Optional[str] = None,
    payee_name: Optional[str] = None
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

    return {
        "upiString": upi_str,
        "qrCodeDataUrl": data_uri,
        "vpa": clean_vpa,
        "payeeName": safe_payee,
        "amount": amount,
        "orderNumber": order_number,
        "bankDetails": None
    }
