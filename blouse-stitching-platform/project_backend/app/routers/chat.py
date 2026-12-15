import re
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app import models
from app.database import get_db
from app.pdf_service import _human_status
from app.security import get_optional_current_user
from app.storefront_config import get_storefront_config

router = APIRouter(prefix="/api", tags=["chat"])


class ChatTurn(BaseModel):
    role: str = "user"
    text: str = ""


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    history: List[ChatTurn] = Field(default_factory=list)


def _extract_budget(text: str) -> Optional[float]:
    m = re.search(r"(?:under|below|within|upto|up to|max|less than)\s*(?:rs\.?|inr|₹)?\s*(\d{3,5})", text, re.I)
    if m:
        return float(m.group(1))
    m2 = re.search(r"(?:₹|rs\.?)\s*(\d{3,5})", text, re.I)
    if m2 and any(w in text.lower() for w in ["budget", "cheap", "afford", "price", "cost", "around"]):
        return float(m2.group(1))
    return None


def _score_designs(query: str, designs: List[models.Design], max_price: Optional[float] = None) -> List[models.Design]:
    q_lower = query.lower()
    stop_words = {
        "show", "me", "find", "blouse", "blouses", "design", "designs", "under", "below",
        "for", "with", "the", "and", "some", "best", "good", "want", "need", "looking",
        "price", "cost", "can", "you", "have", "any", "please", "give", "suggest", "in", "a", "an",
        "saree", "matching", "around", "within"
    }
    tokens = [w for w in re.findall(r"[a-z]+", q_lower) if len(w) > 2 and w not in stop_words]

    candidates = [d for d in designs if d.active]
    if max_price is not None:
        affordable = [d for d in candidates if float(d.price or 0) <= max_price]
        if affordable:
            candidates = affordable

    scored = []
    for d in candidates:
        cat_name = (d.category.name if d.category else "") or ""
        haystack = f"{d.name or ''} {d.description or ''} {cat_name}".lower()
        score = 0.0
        for tok in tokens:
            if tok in haystack:
                score += 3.0 if tok in (d.name or "").lower() or tok in cat_name.lower() else 1.0
        if d.featured:
            score += 0.5
        scored.append((score, float(d.price or 0), d))

    if tokens:
        matched = [item for item in scored if item[0] >= 1.0]
        if matched:
            matched.sort(key=lambda x: (-x[0], x[1]))
            return [x[2] for x in matched[:3]]

    scored.sort(key=lambda x: (-int(bool(x[2].featured)), x[1]))
    return [x[2] for x in scored[:3]]


def _serialize_design(d: models.Design) -> Dict[str, Any]:
    return {
        "id": d.id,
        "name": d.name,
        "price": float(d.price or 0),
        "imageUrl": d.imageUrl,
        "categoryName": d.category.name if d.category else None,
    }


def _find_orders_context(
    query: str,
    db: Session,
    current_user: Optional[models.User],
) -> List[models.Order]:
    explicit_matches = re.findall(r"#?([A-Z]{2,6}[-_]?\d{3,}[A-Z0-9-]*)", query.upper())
    for code in explicit_matches:
        order = (
            db.query(models.Order)
            .options(joinedload(models.Order.design))
            .filter(models.Order.orderNumber.ilike(f"%{code}%"))
            .first()
        )
        if order:
            return [order]

    if current_user:
        return (
            db.query(models.Order)
            .options(joinedload(models.Order.design))
            .filter(models.Order.userId == current_user.id)
            .order_by(models.Order.createdAt.desc())
            .limit(2)
            .all()
        )
    return []


def _saree_styling_tip(q: str) -> Optional[str]:
    if any(k in q for k in ["kanjeevaram", "banarasi", "silk saree", "pattu", "bridal"]):
        return (
            "For **Kanjeevaram, Banarasi, or Silk sarees**, elbow-length or temple-border sleeves with a classic boat neck, "
            "sweetheart neck, or deep back with gold piping / potli buttons look timeless. Keep **1.0 to 1.25 meters** of blouse fabric ready."
        )
    if any(k in q for k in ["organza", "georgette", "chiffon", "net"]):
        return (
            "For **Organza, Georgette, or Chiffon sarees**, padded sweetheart, halter, or sheer-back blouses with satin/crepe lining give a clean tailored drape. "
            "**0.85 to 1.0 meter** of cloth is usually ideal."
        )
    if any(k in q for k in ["cotton", "linen", "handloom", "daily", "office"]):
        return (
            "For **Cotton, Linen, or Handloom sarees**, breathable cotton lining with a crisp collar, round, or boat neck and short/elbow sleeves works best. "
            "**0.75 to 0.85 meters** is plenty for short sleeves."
        )
    return None


@router.post("/chat")
def chat_with_atelier(
    req: ChatRequest,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_current_user),
):
    msg = req.message.strip()
    q = msg.lower()

    all_designs = (
        db.query(models.Design)
        .options(joinedload(models.Design.category))
        .filter(models.Design.active == True)
        .order_by(models.Design.featured.desc(), models.Design.createdAt.desc())
        .all()
    )
    categories = db.query(models.Category).filter(models.Category.active == True).all()
    cfg = get_storefront_config(db)
    active_addons = [a for a in cfg.get("addons", []) if a.get("active", True)]
    capacity_notice = cfg.get("capacityNotice") or {}

    max_price = _extract_budget(msg)
    saree_tip = _saree_styling_tip(q)
    is_greeting = bool(re.match(r"^(hi|hello|hey|namaste|hii+|good\s*(morning|afternoon|evening))\b", q))

    wants_order = any(
        kw in q
        for kw in ["order", "track", "status", "delivery", "dispatch", "balance", "where is", "my stitching"]
    ) or bool(re.search(r"#?[A-Z]{2,6}[-_]?\d{3,}", msg.upper()))
    wants_cloth = any(
        kw in q for kw in ["cloth", "meter", "meters", "fabric", "length", "how much"]
    )
    wants_measure = any(
        kw in q
        for kw in ["measure", "measurement", "size", "bust", "waist", "armhole", "sample blouse", "fit"]
    )
    wants_pickup_pay = any(
        kw in q
        for kw in ["pickup", "pick up", "drop", "pincode", "payment", "upi", "razorpay", "advance", "cod", "pay"]
    )
    wants_alteration = any(
        kw in q for kw in ["alter", "alteration", "loose", "tight", "refund", "cancel", "change"]
    )
    wants_studio = any(
        kw in q for kw in ["custom", "studio", "neck", "sleeve", "addon", "add-on", "piping", "padding", "tassel", "dori"]
    )
    wants_designs = (
        max_price is not None
        or saree_tip is not None
        or any(
            kw in q
            for kw in [
                "design", "designs", "blouse", "bridal", "maggam", "velvet", "silk",
                "boat", "collar", "zardosi", "cotton", "catalogue", "catalog",
                "price", "cheap", "budget", "show", "recommend", "suggest", "saree",
                "party", "festive", "wedding", "collection", "popular", "featured"
            ]
        )
    )

    matched_designs: List[models.Design] = []
    if wants_designs:
        matched_designs = _score_designs(msg, all_designs, max_price=max_price)

    found_orders = _find_orders_context(msg, db, current_user) if wants_order else []

    actions: List[Dict[str, str]] = []
    suggestions = [
        "Show designs under ₹1,500",
        "Saree blouse pairing tips",
        "How much cloth needed?",
        "Track my order",
    ]

    if wants_designs:
        actions.append({"label": "Browse All Designs", "to": "/catalogue"})
    if wants_studio or saree_tip:
        actions.append({"label": "Open Custom Studio", "to": "/studio"})
    if wants_measure:
        actions.append({"label": "Measurement Guide", "to": "/guide"})
    if wants_order:
        actions.append({"label": "Track Order", "to": "/track"})
        if current_user:
            actions.append({"label": "My Orders", "to": "/orders"})

    greeting = f"Namaste {current_user.name.split()[0]}! " if current_user and current_user.name else "Namaste! "
    reply_parts: List[str] = []

    if wants_order:
        if found_orders:
            lines = []
            for ord_item in found_orders:
                stage = _human_status(ord_item.orderStatus)
                bal = float(ord_item.balanceAmount or 0)
                design_label = (
                    ord_item.design.name
                    if ord_item.design
                    else (ord_item.customDesignName or "Custom Blouse")
                )
                if bal > 0 and ord_item.balancePaymentStatus != "VERIFIED":
                    bal_note = f" (Pending balance: ₹{int(bal):,})"
                else:
                    bal_note = " (Payment settled)"
                lines.append(f"**#{ord_item.orderNumber}** — {design_label}: **{stage}**{bal_note}")
            reply_parts.append("Here is your latest order update:\n" + "\n".join(f"• {l}" for l in lines))
            suggestions = ["7-day free alterations", "Show designs under ₹1,500", "Open Custom Studio"]
        elif current_user:
            reply_parts.append(
                f"{greeting}I couldn't find an order on your account yet. You can browse designs or customize your first blouse in Custom Studio!"
            )
            actions.append({"label": "Browse Designs", "to": "/catalogue"})
        else:
            reply_parts.append(
                "To check your order status, please sign in or enter your Order Number (like `ORD-101`) on the Track Order page."
            )
            actions.append({"label": "Sign In", "to": "/login"})
    elif wants_cloth:
        reply_parts.append(
            "For **short sleeves or sleeveless** blouses, **0.75 to 0.85 meters** of cloth is enough. "
            "For **elbow sleeves or heavy bridal/Maggam** work, keep **1.0 to 1.25 meters** ready. "
            "When you choose Pickup & Drop at checkout, we collect your cloth right from your home."
        )
        suggestions = ["How do measurements work?", "Doorstep pickup & payment", "Show designs under ₹1,500"]
    elif wants_measure:
        reply_parts.append(
            "You can enter your measurements once in **Profile / Measurement Guide** (Bust, Waist, Shoulder, Blouse Length, Sleeve Length, Armhole, Front & Back Neck), "
            "or simply pick **Send Sample Blouse with Pickup** at checkout so our master tailor matches your exact fit!"
        )
        suggestions = ["How much cloth needed?", "Open Custom Studio", "7-day free alterations"]
    elif wants_alteration:
        reply_parts.append(
            "Every stitched blouse includes **7-day free alterations**! Once delivered, open **My Orders** or **Track Order** and click **Request Free Alteration** to tell our tailor what needs adjusting."
        )
        if not any(a["to"] == "/orders" for a in actions):
            actions.append({"label": "My Orders", "to": "/orders"})
    elif wants_pickup_pay:
        reply_parts.append(
            "We offer **doorstep Pickup & Drop** — check availability anytime using **Check Pickup** in the top bar. "
            "Payments support **UPI / Razorpay** (full payment or advance + balance when your blouse is ready)."
        )
    elif wants_studio and not wants_designs:
        addon_preview = ", ".join(f"{a.get('name')} (₹{int(a.get('price', 0))})" for a in active_addons[:4])
        reply_parts.append(
            "In **Custom Studio**, you can preview necklines, sleeve lengths, and back styles live before ordering."
            + (f" Available add-ons include {addon_preview}." if addon_preview else "")
        )
        if not actions:
            actions.append({"label": "Open Custom Studio", "to": "/studio"})
    elif saree_tip and max_price is None and "design" not in q and "show" not in q:
        reply_parts.append(saree_tip)
        if matched_designs:
            reply_parts.append("Here are matching styles from our collection:")
    elif wants_designs:
        if matched_designs:
            if max_price is not None:
                reply_parts.append(
                    f"Here are blouse designs within your **₹{int(max_price):,}** budget — tap any card to view or customize:"
                )
            else:
                cat_hint = f" across {', '.join(c.name for c in categories[:4])}" if categories else ""
                reply_parts.append(
                    f"Here are matching blouse designs from our atelier{cat_hint}:"
                )
        else:
            reply_parts.append(
                "Explore our full catalogue or build your own neckline and sleeve combination in Custom Studio!"
            )
        if saree_tip:
            reply_parts.append(saree_tip)
    elif is_greeting:
        reply_parts.append(
            f"{greeting}Welcome to **Ammaji Fashions**! I can help you find blouse designs by budget or saree type, check cloth lengths, guide measurements, or track your stitching order."
        )
        actions = [
            {"label": "Browse Designs", "to": "/catalogue"},
            {"label": "Custom Studio", "to": "/studio"},
        ]
    else:
        reply_parts.append(
            f"{greeting}I'm the **Ammaji Atelier Assistant**. Try asking things like *\"Show bridal designs under ₹2,000\"*, *\"How much cloth for elbow sleeves?\"*, or *\"Track my order\"*!"
        )
        actions = [
            {"label": "Browse Designs", "to": "/catalogue"},
            {"label": "Custom Studio", "to": "/studio"},
        ]

    if capacity_notice.get("enabled") and capacity_notice.get("message") and (wants_order or wants_pickup_pay or is_greeting):
        reply_parts.append(f"\nAtelier Note: {capacity_notice.get('message')}")

    return {
        "reply": "\n".join(reply_parts),
        "designs": [_serialize_design(d) for d in matched_designs],
        "actions": actions[:3],
        "suggestions": suggestions,
        "whatsappText": f"Hi Ammaji Fashions! I have a question: {msg}",
        "mode": "assistant",
    }
