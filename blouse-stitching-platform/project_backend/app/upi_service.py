import io
import re
import base64
import urllib.parse
from typing import Optional
import qrcode
from sqlalchemy.orm import Session
from app.config import settings
from app import models

def get_effective_upi_config(db: Optional[Session] = None) -> tuple[str, str, bool, str]:
    """
    Returns (upi_vpa, upi_payee_name, lock_amount_in_qr, source), checking
    admin-saved database settings first and falling back to environment config.
    """
    vpa = settings.UPI_VPA.strip()
    payee = settings.UPI_PAYEE_NAME.strip()
    lock_amount = False
    source = "env"

    if db is not None:
        rows = (
            db.query(models.StoreSetting)
            .filter(models.StoreSetting.key.in_(["upi_vpa", "upi_payee_name", "upi_lock_amount"]))
            .all()
        )
        mapping = {row.key: (row.value or "").strip() for row in rows}
        if mapping.get("upi_vpa"):
            vpa = mapping["upi_vpa"]
            source = "database"
        if mapping.get("upi_payee_name"):
            payee = mapping["upi_payee_name"]
            source = "database"
        if mapping.get("upi_lock_amount"):
            lock_amount = mapping["upi_lock_amount"].lower() in ("true", "1", "yes")

    return vpa, payee, lock_amount, source

def generate_upi_payment_info(
    amount: float,
    order_number: str,
    upi_vpa: Optional[str] = None,
    payee_name: Optional[str] = None,
    lock_amount: bool = False
) -> dict:
    # Sanitize payee name: keep ASCII alphanumerics & spaces so GPay/PhonePe/Paytm parsers never fail
    raw_payee = payee_name or settings.UPI_PAYEE_NAME
    safe_payee = re.sub(r'[^a-zA-Z0-9 ]', ' ', raw_payee)
    safe_payee = ' '.join(safe_payee.split()) or "Ammaji Fashions"
    encoded_payee = urllib.parse.quote(safe_payee, safe="")

    clean_vpa = (upi_vpa or settings.UPI_VPA).strip()
    is_configured = bool(clean_vpa) and clean_vpa.lower() != "ammajifashions@upi"

    # Standard NPCI URI: omit fixed &am= by default so personal bank VPAs scan cleanly
    # across Google Pay, PhonePe, and Paytm without triggering P2P dynamic-QR blocks.
    if lock_amount and amount and amount > 0:
        upi_str = f"upi://pay?pa={clean_vpa}&pn={encoded_payee}&am={amount:.2f}&cu=INR"
    else:
        upi_str = f"upi://pay?pa={clean_vpa}&pn={encoded_payee}&cu=INR"

    # High-contrast ISO-compliant QR (4-module quiet zone + crisp black on white)
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(upi_str)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#000000", back_color="#ffffff")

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
        "lockAmountInQr": lock_amount,
        "upiConfigured": is_configured,
        "bankDetails": None
    }
