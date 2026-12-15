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


STATUS_PROGRESS = {
    "ORDER_PLACED": 12,
    "PAYMENT_UNDER_REVIEW": 18,
    "PAYMENT_CONFIRMED": 25,
    "MATERIAL_AWAITING": 32,
    "MATERIAL_RECEIVED": 45,
    "DESIGNING_IN_PROGRESS": 58,
    "STITCHING_IN_PROGRESS": 72,
    "QUALITY_CHECK": 85,
    "READY_FOR_DELIVERY": 92,
    "SHIPPED": 96,
    "DELIVERED": 100,
    "CANCELLED": 0,
}


def _extract_budget(text: str) -> Optional[float]:
    m = re.search(r"(?:under|below|within|upto|up to|max|less than)\s*(?:rs\.?|inr|₹)?\s*(\d{3,5})", text, re.I)
    if m:
        return float(m.group(1))
    m2 = re.search(r"(?:₹|rs\.?)\s*(\d{3,5})", text, re.I)
    if m2 and any(w in text.lower() for w in ["budget", "cheap", "afford", "price", "cost", "around"]):
        return float(m2.group(1))
    return None


def _extract_order_candidates(text: str) -> List[str]:
    upper = text.upper()
    q_lower = text.lower()
    matches: List[str] = []
    # Matches BL202612150001, ORD-123, AF-101, #BL..., etc.
    for m in re.findall(r"#?([A-Z]{1,6}[-_]?\d{3,}[A-Z0-9-]*)", upper):
        matches.append(m.strip("#"))
    # Match 8+ digit pure numeric IDs (avoid treating 6-digit Indian pincodes as order numbers)
    if not any(k in q_lower for k in ["pincode", "pin code", "pin ", "zip"]):
        for m in re.findall(r"\b(\d{8,16})\b", upper):
            if m not in matches:
                matches.append(m)
    return matches


def _score_designs(query: str, designs: List[models.Design], max_price: Optional[float] = None) -> List[models.Design]:
    q_lower = query.lower()
    stop_words = {
        "show", "me", "find", "blouse", "blouses", "design", "designs", "under", "below",
        "for", "with", "the", "and", "some", "best", "good", "want", "need", "looking",
        "price", "cost", "can", "you", "have", "any", "please", "give", "suggest", "in", "a", "an",
        "saree", "matching", "around", "within", "all", "list", "catalogue", "catalog", "available"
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
            return [x[2] for x in matched[:6]]

    scored.sort(key=lambda x: (-int(bool(x[2].featured)), x[1]))
    return [x[2] for x in scored[:6]]


def _serialize_design(d: models.Design) -> Dict[str, Any]:
    return {
        "id": d.id,
        "name": d.name,
        "description": (d.description or "").strip()[:110],
        "price": float(d.price or 0),
        "imageUrl": d.imageUrl,
        "featured": bool(d.featured),
        "categoryName": d.category.name if d.category else None,
    }


def _serialize_order(o: models.Order) -> Dict[str, Any]:
    design_name = (
        o.design.name
        if o.design
        else (o.customDesignName or "Custom Blouse Design")
    )
    latest_comment = None
    if o.statusHistory:
        latest_comment = o.statusHistory[0].comment
    return {
        "id": o.id,
        "orderNumber": o.orderNumber,
        "designName": design_name,
        "imageUrl": o.design.imageUrl if o.design else None,
        "orderStatus": o.orderStatus,
        "statusLabel": _human_status(o.orderStatus),
        "progressPct": STATUS_PROGRESS.get(o.orderStatus or "", 20),
        "amount": float(o.amount or 0),
        "paidAmount": float(o.paidAmount or 0),
        "balanceAmount": float(o.balanceAmount or 0),
        "paymentStatus": o.paymentStatus,
        "paymentType": o.paymentType,
        "balancePaymentStatus": o.balancePaymentStatus,
        "courierOption": o.courierOption,
        "recipientName": o.recipientName,
        "deliveryAddress": o.deliveryAddress,
        "alterationStatus": o.alterationStatus,
        "latestComment": latest_comment,
        "createdAt": o.createdAt.isoformat() if o.createdAt else None,
    }


def _find_orders_context(
    query: str,
    db: Session,
    current_user: Optional[models.User],
) -> List[models.Order]:
    order_codes = _extract_order_candidates(query)
    for code in order_codes:
        exact = (
            db.query(models.Order)
            .options(joinedload(models.Order.design), joinedload(models.Order.statusHistory))
            .filter(models.Order.orderNumber.ilike(code))
            .first()
        )
        if exact:
            return [exact]
        partial = (
            db.query(models.Order)
            .options(joinedload(models.Order.design), joinedload(models.Order.statusHistory))
            .filter(models.Order.orderNumber.ilike(f"%{code}%"))
            .order_by(models.Order.createdAt.desc())
            .limit(3)
            .all()
        )
        if partial:
            return partial

    if current_user:
        return (
            db.query(models.Order)
            .options(joinedload(models.Order.design), joinedload(models.Order.statusHistory))
            .filter(models.Order.userId == current_user.id)
            .order_by(models.Order.createdAt.desc())
            .limit(3)
            .all()
        )
    return []


def _match_studio_option(q: str, options: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    active = [o for o in options if o.get("active", True)]
    ignore = {"back", "neck", "with", "sleeves", "sleeve", "and", "the", "for"}
    best = None
    best_hits = 0
    for opt in active:
        label_words = {
            w for w in re.findall(r"[a-z]+", f"{opt.get('label', '')} {opt.get('name', '')}".lower())
            if len(w) > 2 and w not in ignore
        }
        hits = sum(1 for w in label_words if w in q)
        if hits > best_hits:
            best_hits = hits
            best = opt
    return best if best_hits > 0 else None


def _build_studio_estimate(q: str, studio_cfg: Dict[str, Any]) -> Dict[str, Any]:
    base = float(studio_cfg.get("basePrice") or 1200)
    pad_price = float(studio_cfg.get("paddingPrice") or 250)
    pipe_price = float(studio_cfg.get("pipingPrice") or 150)

    front = _match_studio_option(q, studio_cfg.get("frontNeckOptions", []))
    back = _match_studio_option(q, studio_cfg.get("backDesignOptions", []))
    sleeve = _match_studio_option(q, studio_cfg.get("sleeveOptions", []))

    include_pad = any(k in q for k in ["pad", "padded", "cup"])
    include_pipe = any(k in q for k in ["piping", "zari"])

    matched_reqs = []
    for req in studio_cfg.get("extraRequirements", []):
        if not req.get("active", True):
            continue
        words = [w for w in re.findall(r"[a-z]+", (req.get("label") or "").lower()) if len(w) > 2]
        if any(w in q for w in words):
            matched_reqs.append(req)

    items = [{"label": "Base Stitching & Lining", "price": base}]
    if front:
        items.append({"label": f"Front: {front.get('label')}", "price": float(front.get("price") or 0)})
    if back:
        items.append({"label": f"Back: {back.get('label')}", "price": float(back.get("price") or 0)})
    if sleeve:
        items.append({"label": f"Sleeves: {sleeve.get('label')}", "price": float(sleeve.get("price") or 0)})
    if include_pad:
        items.append({"label": "Padded Cups", "price": pad_price})
    if include_pipe:
        items.append({"label": "Gold Border Piping", "price": pipe_price})
    for r in matched_reqs:
        items.append({"label": r.get("label"), "price": float(r.get("price") or 0)})

    total = sum(float(i["price"]) for i in items)
    return {
        "items": items,
        "total": total,
        "advance20": round(total * 0.2),
    }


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
    categories = db.query(models.Category).filter(models.Category.active == True).order_by(models.Category.name.asc()).all()
    cfg = get_storefront_config(db)
    active_addons = [a for a in cfg.get("addons", []) if a.get("active", True)]
    capacity_notice = cfg.get("capacityNotice") or {}
    studio_cfg = cfg.get("studioConfig") or {}

    max_price = _extract_budget(msg)
    order_codes = _extract_order_candidates(msg)
    saree_tip = _saree_styling_tip(q)
    is_greeting = bool(re.match(r"^(hi|hello|hey|namaste|hii+|good\s*(morning|afternoon|evening))\b", q))

    wants_wishlist = any(kw in q for kw in ["wishlist", "saved design", "liked", "favorite", "favourite"])
    wants_order = (
        bool(order_codes)
        or any(
            kw in q
            for kw in ["order", "track", "status", "delivery", "dispatch", "balance", "where is", "my stitching"]
        )
    )
    wants_cloth = any(
        kw in q for kw in ["cloth", "meter", "meters", "fabric", "length", "how much cloth"]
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
        kw in q
        for kw in [
            "custom", "studio", "neck", "sleeve", "addon", "add-on", "piping", "padding",
            "tassel", "dori", "estimate", "sweetheart", "boat", "puff", "potli", "mandarin",
            "collar", "backless", "keyhole", "queen anne", "requirement"
        ]
    )
    wants_categories = any(kw in q for kw in ["category", "categories", "type", "types"])
    wants_designs = (
        max_price is not None
        or saree_tip is not None
        or wants_categories
        or (
            not wants_studio
            and any(
                kw in q
                for kw in [
                    "design", "designs", "blouse", "bridal", "maggam", "velvet", "silk",
                    "zardosi", "cotton", "catalogue", "catalog",
                    "price", "cheap", "budget", "show", "recommend", "suggest", "saree",
                    "party", "festive", "wedding", "collection", "popular", "featured", "all"
                ]
            )
        )
    )

    matched_designs: List[models.Design] = []
    if wants_designs:
        matched_designs = _score_designs(msg, all_designs, max_price=max_price)

    found_orders = _find_orders_context(msg, db, current_user) if wants_order else []

    actions: List[Dict[str, str]] = []
    suggestions = [
        "Show all designs",
        "Custom Studio prices",
        "Track my order",
        "My wishlist",
        "My measurements",
    ]

    response_addons: List[Dict[str, Any]] = []
    response_categories: List[str] = []
    response_measurements: Optional[Dict[str, Any]] = None
    response_estimate: Optional[Dict[str, Any]] = None

    if wants_designs:
        actions.append({"label": "Browse Full Catalogue", "to": "/catalogue"})
        response_categories = [c.name for c in categories]

    if wants_studio:
        actions.append({"label": "Open Custom Studio", "to": "/studio"})
        response_estimate = _build_studio_estimate(q, studio_cfg)
        active_reqs = [r for r in studio_cfg.get("extraRequirements", []) if r.get("active", True)]
        response_addons = [
            {
                "id": a.get("id"),
                "name": a.get("name"),
                "price": float(a.get("price") or 0),
                "description": a.get("description") or "",
            }
            for a in active_addons
        ]
        for r in active_reqs:
            response_addons.append({
                "id": r.get("id"),
                "name": f"Studio: {r.get('label')}",
                "price": float(r.get("price") or 0),
                "description": r.get("desc") or "",
            })

    if wants_measure:
        actions.append({"label": "Measurement Guide", "to": "/guide"})
        if current_user and current_user.userMeasurement:
            um = current_user.userMeasurement
            meas_dict = {
                "Bust": um.bust,
                "Waist": um.waist,
                "Shoulder": um.shoulder,
                "Blouse Length": um.blouseLength,
                "Sleeve Length": um.sleeveLength,
                "Armhole": um.armhole,
                "Front Neck": um.frontNeck,
                "Back Neck": um.backNeck,
            }
            cleaned = {k: v for k, v in meas_dict.items() if v is not None}
            if cleaned:
                response_measurements = cleaned

    if wants_order:
        actions.append({"label": "Open Track Order", "to": "/track"})
        if current_user:
            actions.append({"label": "My Orders", "to": "/orders"})

    greeting = f"Namaste {current_user.name.split()[0]}! " if current_user and current_user.name else "Namaste! "
    reply_parts: List[str] = []

    if wants_wishlist:
        if current_user:
            wish_rows = (
                db.query(models.WishlistItem)
                .options(joinedload(models.WishlistItem.design).joinedload(models.Design.category))
                .filter(models.WishlistItem.userId == current_user.id)
                .all()
            )
            wish_designs = [w.design for w in wish_rows if w.design and w.design.active]
            if wish_designs:
                matched_designs = wish_designs[:6]
                reply_parts.append(f"{greeting}Here are your **{len(wish_designs)}** saved wishlist designs:")
                actions.append({"label": "Open Wishlist", "to": "/wishlist"})
            else:
                reply_parts.append(f"{greeting}Your wishlist is empty right now. Here are popular designs to explore:")
                matched_designs = all_designs[:4]
                actions.append({"label": "Browse Catalogue", "to": "/catalogue"})
        else:
            reply_parts.append("Sign in to view your saved wishlist designs anytime!")
            actions.append({"label": "Sign In", "to": "/login"})
    elif wants_order:
        if found_orders:
            reply_parts.append(
                f"Here {'is' if len(found_orders) == 1 else 'are'} the live order detail{'s' if len(found_orders) > 1 else ''} from our atelier:"
            )
            suggestions = ["Show all designs", "7-day free alterations", "Custom Studio prices"]
        elif order_codes:
            reply_parts.append(
                f"I couldn't find an order matching **#{order_codes[0]}**. Please double-check the exact order number (like `BL2026...`), or open the Track Order page."
            )
        elif current_user:
            reply_parts.append(
                f"{greeting}You haven't placed an order on this account yet. Browse our designs below or customize a blouse in Custom Studio!"
            )
            matched_designs = all_designs[:4]
            actions.append({"label": "Browse Designs", "to": "/catalogue"})
        else:
            reply_parts.append(
                "Please enter your **Order Number** right here (for example `BL202612150001`), or sign in to view all your active orders automatically."
            )
            actions.append({"label": "Sign In", "to": "/login"})
    elif wants_cloth:
        reply_parts.append(
            "For **short sleeves or sleeveless** blouses, **0.75 to 0.85 meters** of cloth is enough. "
            "For **elbow sleeves or heavy bridal/Maggam** work, keep **1.0 to 1.25 meters** ready. "
            "When you choose Pickup & Drop at checkout, we collect your cloth right from your home."
        )
    elif wants_measure:
        if response_measurements:
            reply_parts.append(
                f"{greeting}Here are your **saved blouse measurements** (in inches). You can update them anytime in your Profile:"
            )
            actions.append({"label": "Edit in Profile", "to": "/profile"})
        else:
            reply_parts.append(
                "You can save your 8-point measurements (Bust, Waist, Shoulder, Blouse Length, Sleeve Length, Armhole, Front & Back Neck) in Profile / Measurement Guide, "
                "or simply select **Send Sample Blouse with Pickup** at checkout so our tailor copies its exact fit!"
            )
    elif wants_alteration:
        reply_parts.append(
            "Every stitched blouse includes **7-day free alterations**! Once delivered, open **My Orders** or **Track Order** and tap **Request Free Alteration**."
        )
        if not any(a["to"] == "/orders" for a in actions):
            actions.append({"label": "My Orders", "to": "/orders"})
    elif wants_pickup_pay:
        reply_parts.append(
            "We offer **doorstep Pickup & Drop** — type any **6-digit pincode** right here to check availability! "
            "Pay securely via **UPI / Razorpay** (full payment or 20% advance + balance when your blouse is ready)."
        )
    elif wants_studio:
        reply_parts.append(
            "Here is the live **Custom Studio price estimate** based on our current atelier rates, along with available studio requirements & add-ons:"
        )
    elif saree_tip and max_price is None and "design" not in q and "show" not in q:
        reply_parts.append(saree_tip)
        if matched_designs:
            reply_parts.append("Here are matching styles from our collection:")
    elif wants_designs:
        if matched_designs:
            if max_price is not None:
                reply_parts.append(
                    f"Showing **{len(matched_designs)}** blouse design{'s' if len(matched_designs) > 1 else ''} within **₹{int(max_price):,}** — tap any card to view or order:"
                )
            else:
                reply_parts.append(
                    f"Showing **{len(matched_designs)}** blouse design{'s' if len(matched_designs) > 1 else ''} from our atelier — tap any card to view details or order:"
                )
        else:
            reply_parts.append(
                "Explore our full catalogue or build your own neckline and sleeve combination in Custom Studio!"
            )
        if saree_tip:
            reply_parts.append(saree_tip)
    elif is_greeting:
        reply_parts.append(
            f"{greeting}Welcome to **Ammaji Fashions**! Paste an **Order Number**, type a **6-digit pincode**, ask for **Custom Studio prices**, or browse designs below."
        )
        matched_designs = all_designs[:4]
        response_categories = [c.name for c in categories]
        actions = [
            {"label": "Browse Catalogue", "to": "/catalogue"},
            {"label": "Custom Studio", "to": "/studio"},
        ]
    else:
        reply_parts.append(
            f"{greeting}I'm the **Ammaji Atelier Assistant**. Try typing an **Order Number**, a **6-digit pincode**, *\"Estimate boat neck & puff sleeves\"*, *\"My wishlist\"*, or *\"Bridal under ₹2,000\"*!"
        )
        matched_designs = all_designs[:3]
        actions = [
            {"label": "Browse Designs", "to": "/catalogue"},
            {"label": "Custom Studio", "to": "/studio"},
        ]

    if capacity_notice.get("enabled") and capacity_notice.get("message") and (wants_order or wants_pickup_pay or is_greeting):
        reply_parts.append(f"Atelier Note: {capacity_notice.get('message')}")

    return {
        "reply": "\n".join(reply_parts),
        "orders": [_serialize_order(o) for o in found_orders],
        "designs": [_serialize_design(d) for d in matched_designs],
        "categories": response_categories,
        "addons": response_addons,
        "measurements": response_measurements,
        "estimate": response_estimate,
        "actions": actions[:3],
        "suggestions": suggestions,
        "whatsappText": f"Hi Ammaji Fashions! I have a question: {msg}",
        "mode": "assistant",
    }
