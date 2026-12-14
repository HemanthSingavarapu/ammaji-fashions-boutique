import base64
import hashlib
import hmac
import json
import random
import re
import urllib.request
import urllib.error
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query, status, HTTPException
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app import models, schemas
from app.realtime import notify_storefront
from app.upi_service import generate_upi_payment_info, get_effective_upi_config

router = APIRouter(prefix="/api/payments", tags=["payments"])

@router.get("/config")
def get_payment_config():
    """
    Exposes public payment gateway availability (never returns key secret).
    """
    enabled = bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)
    return {
        "razorpayEnabled": enabled,
        "razorpayKeyId": settings.RAZORPAY_KEY_ID if enabled else None,
        "currency": "INR"
    }

@router.post("/razorpay/create-order")
def create_razorpay_order(
    request: schemas.RazorpayCreateOrderRequest,
    db: Session = Depends(get_db)
):
    """
    Creates a server-verified Razorpay Order in INR paise.
    """
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay keys are not configured on the server."
        )

    order = db.query(models.Order).filter(models.Order.id == request.orderId).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    effective_type = request.paymentType if request.paymentType in ("ADVANCE_20", "FULL") else (order.paymentType or "ADVANCE_20")
    if effective_type == "ADVANCE_20":
        expected_paid = round((order.amount or 0.0) * 0.20)
    else:
        expected_paid = float(order.amount or 0.0)
    expected_balance = max(0.0, float(order.amount or 0.0) - expected_paid)
    amount_paise = max(100, int(round(expected_paid * 100)))

    payload = json.dumps({
        "amount": amount_paise,
        "currency": "INR",
        "receipt": order.orderNumber,
        "notes": {
            "orderId": str(order.id),
            "orderNumber": order.orderNumber,
            "paymentType": effective_type
        }
    }).encode("utf-8")

    auth_token = base64.b64encode(
        f"{settings.RAZORPAY_KEY_ID}:{settings.RAZORPAY_KEY_SECRET}".encode("utf-8")
    ).decode("ascii")

    req = urllib.request.Request(
        "https://api.razorpay.com/v1/orders",
        data=payload,
        headers={
            "Authorization": f"Basic {auth_token}",
            "Content-Type": "application/json"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            rzp_order = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="ignore")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Razorpay order creation failed: {err_body or e.reason}"
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not connect to Razorpay: {str(e)}"
        )

    order.paymentType = effective_type
    order.paidAmount = expected_paid
    order.balanceAmount = expected_balance
    db.commit()

    return {
        "razorpayOrderId": rzp_order["id"],
        "amount": amount_paise,
        "currency": "INR",
        "keyId": settings.RAZORPAY_KEY_ID,
        "orderNumber": order.orderNumber,
        "paidAmount": expected_paid,
        "balanceAmount": expected_balance
    }

@router.post("/razorpay/verify", response_model=schemas.PaymentResponse)
def verify_razorpay_payment(
    request: schemas.RazorpayVerifyRequest,
    db: Session = Depends(get_db)
):
    """
    Verifies Razorpay HMAC-SHA256 payment signature and confirms the stitching order.
    """
    if not settings.RAZORPAY_KEY_SECRET:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay secret is not configured on the server."
        )

    order = db.query(models.Order).filter(models.Order.id == request.orderId).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    message = f"{request.razorpay_order_id}|{request.razorpay_payment_id}".encode("utf-8")
    expected_sig = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
        message,
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(expected_sig, (request.razorpay_signature or "").strip()):
        history = models.OrderStatusHistory(
            orderId=order.id,
            status="PAYMENT_FAILED",
            comment="Razorpay payment signature verification failed.",
            updatedBy="SYSTEM"
        )
        db.add(history)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment verification failed. Invalid Razorpay signature."
        )

    effective_type = request.paymentType if request.paymentType in ("ADVANCE_20", "FULL") else (order.paymentType or "ADVANCE_20")
    if effective_type == "ADVANCE_20":
        expected_paid = round((order.amount or 0.0) * 0.20)
    else:
        expected_paid = float(order.amount or 0.0)
    expected_balance = max(0.0, float(order.amount or 0.0) - expected_paid)

    order.paymentType = effective_type
    order.paidAmount = expected_paid
    order.balanceAmount = expected_balance
    order.transactionNumber = request.razorpay_payment_id
    order.paymentStatus = "SUCCESS"
    order.orderStatus = "PAYMENT_CONFIRMED"

    payment = db.query(models.Payment).filter(models.Payment.orderId == order.id).first()
    if not payment:
        payment = models.Payment(
            orderId=order.id,
            amount=expected_paid,
            paymentMethod="RAZORPAY",
            paymentReference=request.razorpay_payment_id,
            status="SUCCESS",
            verifiedAt=datetime.utcnow()
        )
        db.add(payment)
    else:
        payment.amount = expected_paid
        payment.paymentMethod = "RAZORPAY"
        payment.paymentReference = request.razorpay_payment_id
        payment.status = "SUCCESS"
        payment.verifiedAt = datetime.utcnow()
        payment.rejectionReason = None

    mode_text = "20% Advance Booking" if effective_type == "ADVANCE_20" else "Full Payment"
    history = models.OrderStatusHistory(
        orderId=order.id,
        status="PAYMENT_CONFIRMED",
        comment=f"Verified Razorpay {mode_text} (₹{expected_paid}). Payment ID: {request.razorpay_payment_id}",
        updatedBy="RAZORPAY"
    )
    db.add(history)
    db.commit()
    db.refresh(payment)

    notify_storefront("orders")
    return payment

@router.get("/upi-info")
def get_upi_payment_info(
    orderId: Optional[int] = Query(None),
    amount: Optional[float] = Query(None),
    orderNumber: Optional[str] = Query(None),
    mode: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    target_amount = amount or 0.0
    target_order_number = orderNumber or "NEW_ORDER"

    if orderId:
        order = db.query(models.Order).filter(models.Order.id == orderId).first()
        if order:
            target_order_number = order.orderNumber
            if target_amount <= 0:
                if mode == "balance" and order.balanceAmount and order.balanceAmount > 0:
                    target_amount = order.balanceAmount
                else:
                    target_amount = order.paidAmount if (order.paidAmount and order.paidAmount > 0) else order.amount

    upi_vpa, upi_payee_name, lock_amount, _ = get_effective_upi_config(db)
    return generate_upi_payment_info(
        amount=target_amount,
        order_number=target_order_number,
        upi_vpa=upi_vpa,
        payee_name=upi_payee_name,
        lock_amount=lock_amount
    )

@router.post("/submit-utr", response_model=schemas.PaymentResponse)
def submit_utr(
    request: schemas.UtrSubmitRequest,
    db: Session = Depends(get_db)
):
    """
    Production-grade UTR submission endpoint:
    - Enforces mandatory 10-22 char UTR (standard 12-digit UPI reference)
    - Prevents replay attacks (duplicate UTRs)
    - Sets order to UNDER_REVIEW so users cannot fake payment
    """
    raw_utr = request.utrNumber.strip() if request.utrNumber else ""
    clean_utr = re.sub(r'[^a-zA-Z0-9]', '', raw_utr).upper()

    if not clean_utr or len(clean_utr) < 10 or len(clean_utr) > 22:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid 12-digit UPI Reference / UTR Number (10-22 characters) is required from Google Pay, PhonePe, Paytm, or BHIM."
        )

    order = db.query(models.Order).filter(models.Order.id == request.orderId).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if order.orderStatus == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This order has already been cancelled."
        )

    if order.paymentStatus == "SUCCESS":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment for this order is already confirmed."
        )

    # Anti-Replay Check: Ensure this UTR was not already accepted or submitted for a different order
    existing_txn = db.query(models.Payment).filter(
        models.Payment.paymentReference == clean_utr,
        models.Payment.orderId != order.id,
        models.Payment.status.in_(["UNDER_REVIEW", "SUCCESS"])
    ).first()
    if existing_txn:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This UPI Reference / UTR ({clean_utr}) was already submitted for another order. Please check your transaction receipt."
        )

    # Server-side amount enforcement
    effective_payment_type = request.paymentType or order.paymentType or "ADVANCE_20"
    if effective_payment_type == "ADVANCE_20":
        expected_paid = round(order.amount * 0.20)
    else:
        expected_paid = order.amount
    expected_balance = max(0.0, order.amount - expected_paid)

    order.paymentType = effective_payment_type
    order.paidAmount = expected_paid
    order.balanceAmount = expected_balance
    order.transactionNumber = clean_utr
    order.paymentStatus = "UNDER_REVIEW"
    order.orderStatus = "PAYMENT_UNDER_REVIEW"

    # Create or update payment record
    payment = db.query(models.Payment).filter(models.Payment.orderId == order.id).first()
    if not payment:
        payment = models.Payment(
            orderId=order.id,
            amount=expected_paid,
            paymentMethod="UPI_TRANSFER",
            paymentReference=clean_utr,
            status="UNDER_REVIEW"
        )
        db.add(payment)
    else:
        payment.amount = expected_paid
        payment.paymentMethod = "UPI_TRANSFER"
        payment.paymentReference = clean_utr
        payment.status = "UNDER_REVIEW"
        payment.rejectionReason = None

    # Audit history log
    history = models.OrderStatusHistory(
        orderId=order.id,
        status="PAYMENT_UNDER_REVIEW",
        comment=f"Customer submitted UPI Payment Proof (₹{expected_paid}) with UTR: {clean_utr}. Awaiting boutique owner bank verification.",
        updatedBy="CUSTOMER"
    )
    db.add(history)

    db.commit()
    db.refresh(payment)
    notify_storefront("orders")
    return payment

@router.post("/dummy", response_model=schemas.PaymentResponse)
def process_dummy_payment(
    orderId: int = Query(...),
    success: bool = Query(...),
    transactionNumber: Optional[str] = Query(None),
    paymentType: Optional[str] = Query(None),
    paidAmount: Optional[float] = Query(None),
    balanceAmount: Optional[float] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Development/Sandbox simulated payment endpoint.
    In real production, this is superseded by the /submit-utr + admin verification workflow.
    """
    order = db.query(models.Order).filter(models.Order.id == orderId).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found or session expired. Please refresh checkout.")

    effective_txn = transactionNumber
    if not effective_txn or not effective_txn.strip():
        date_str = datetime.now().strftime("%Y%m%d")
        effective_txn = f"TXN-{date_str}-{random.randint(100000, 999999)}"

    effective_paid = paidAmount
    if effective_paid is None:
        if paymentType == "ADVANCE_20":
            effective_paid = round(order.amount * 0.20)
        else:
            effective_paid = order.amount

    effective_balance = balanceAmount
    if effective_balance is None and order.amount is not None:
        effective_balance = max(0.0, order.amount - (effective_paid or 0.0))

    if paymentType is not None:
        order.paymentType = paymentType

    order.paidAmount = effective_paid
    order.balanceAmount = effective_balance
    order.transactionNumber = effective_txn

    payment = db.query(models.Payment).filter(models.Payment.orderId == order.id).first()
    if not payment:
        payment = models.Payment(
            orderId=order.id,
            amount=effective_paid if effective_paid is not None else order.amount,
            paymentMethod=paymentType or "ONLINE_PAYMENT",
            paymentReference=effective_txn
        )
        db.add(payment)
    else:
        payment.amount = effective_paid if effective_paid is not None else order.amount
        payment.paymentReference = effective_txn

    if success:
        payment.status = "SUCCESS"
        order.paymentStatus = "SUCCESS"
        order.orderStatus = "PAYMENT_CONFIRMED"

        mode_text = "20% Advance Booking Fee" if order.paymentType == "ADVANCE_20" else "Full Payment"
        comment = f"Payment successful via {mode_text} (₹{effective_paid}). Txn Ref: {effective_txn}"

        history = models.OrderStatusHistory(
            orderId=order.id,
            status="PAYMENT_CONFIRMED",
            comment=comment,
            updatedBy="SYSTEM"
        )
        db.add(history)
    else:
        payment.status = "FAILED"
        order.paymentStatus = "FAILED"
        order.orderStatus = "CANCELLED"
        order.paidAmount = 0.0
        order.balanceAmount = 0.0
        order.transactionNumber = None
        order.refundStatus = None
        order.refundInitiatedAt = None

        history = models.OrderStatusHistory(
            orderId=order.id,
            status="CANCELLED",
            comment="Payment cancelled by customer during checkout. Order not placed.",
            updatedBy="SYSTEM"
        )
        db.add(history)

    db.commit()
    db.refresh(payment)
    notify_storefront("orders")
    return payment
