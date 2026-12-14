import json
from typing import Any, Dict, List
from sqlalchemy.orm import Session
from app import models

DEFAULT_CHECKOUT_ADDONS: List[Dict[str, Any]] = [
    {
        "id": "tassels",
        "name": "Designer Tassels",
        "price": 150,
        "description": "Handcrafted gold-bead & silk thread latkans tied to your back dori.",
        "previewStyle": "tassels",
        "previewNote": "Hand-beaded bridal silk latkans matching your saree border.",
        "imageUrl": "",
        "active": True,
    },
    {
        "id": "padded",
        "name": "Padded Cups",
        "price": 250,
        "description": "Soft breathable contoured inner cups stitched seamlessly into the lining.",
        "previewStyle": "padded",
        "previewNote": "Smooth structured support without visible bra straps.",
        "imageUrl": "",
        "active": True,
    },
    {
        "id": "premiumLining",
        "name": "Premium Silk Lining",
        "price": 200,
        "description": "Upgraded mulmul / silk-blend inner lining for rich drape & comfort.",
        "previewStyle": "lining",
        "previewNote": "Pre-washed skin-friendly inner fabric preventing irritation.",
        "imageUrl": "",
        "active": True,
    },
    {
        "id": "sareeFallPico",
        "name": "Saree Fall & Pico",
        "price": 150,
        "description": "Matching cotton fall neatly stitched + clean pico edging on both saree ends.",
        "previewStyle": "fall_pico",
        "previewNote": "Invisible hand-hemming matched to your saree shade.",
        "imageUrl": "",
        "active": True,
    },
    {
        "id": "contrastPiping",
        "name": "Contrast Piping",
        "price": 100,
        "description": "Crisp contrasting zari or silk piping around neckline, sleeves, and waist.",
        "previewStyle": "piping",
        "previewNote": "Clean cord piping framing the neck and sleeve edges.",
        "imageUrl": "",
        "active": True,
    },
]

DEFAULT_CAPACITY_NOTICE: Dict[str, Any] = {
    "enabled": False,
    "title": "Bridal Season Notice",
    "message": "High wedding season demand — current blouse stitching turnaround is 7–8 days.",
}


def _upsert_setting(db: Session, key: str, raw_value: str) -> None:
    row = db.query(models.StoreSetting).filter(models.StoreSetting.key == key).first()
    if not row:
        db.add(models.StoreSetting(key=key, value=raw_value))
    else:
        row.value = raw_value


def get_storefront_config(db: Session) -> Dict[str, Any]:
    addons = [dict(item) for item in DEFAULT_CHECKOUT_ADDONS]
    capacity = dict(DEFAULT_CAPACITY_NOTICE)

    addons_row = db.query(models.StoreSetting).filter(models.StoreSetting.key == "checkout_addons").first()
    if addons_row and (addons_row.value or "").strip():
        try:
            parsed = json.loads(addons_row.value)
            if isinstance(parsed, list):
                cleaned = []
                for item in parsed:
                    if not isinstance(item, dict):
                        continue
                    item_id = str(item.get("id") or "").strip()
                    name = str(item.get("name") or "").strip()
                    if not item_id or not name:
                        continue
                    cleaned.append({
                        "id": item_id,
                        "name": name,
                        "price": max(0.0, float(item.get("price") or 0)),
                        "description": str(item.get("description") or "").strip(),
                        "previewStyle": str(item.get("previewStyle") or "custom").strip(),
                        "previewNote": str(item.get("previewNote") or "").strip(),
                        "imageUrl": str(item.get("imageUrl") or "").strip(),
                        "active": bool(item.get("active", True)),
                    })
                addons = cleaned
        except Exception:
            pass

    cap_row = db.query(models.StoreSetting).filter(models.StoreSetting.key == "capacity_notice").first()
    if cap_row and (cap_row.value or "").strip():
        try:
            parsed_cap = json.loads(cap_row.value)
            if isinstance(parsed_cap, dict):
                capacity = {
                    "enabled": bool(parsed_cap.get("enabled", False)),
                    "title": str(parsed_cap.get("title") or DEFAULT_CAPACITY_NOTICE["title"]).strip(),
                    "message": str(parsed_cap.get("message") or "").strip(),
                }
        except Exception:
            pass

    return {"addons": addons, "capacityNotice": capacity}


def save_storefront_config(db: Session, addons: Any = None, capacity_notice: Any = None) -> Dict[str, Any]:
    if addons is not None:
        normalized_addons = []
        for idx, item in enumerate(addons):
            data = item.model_dump() if hasattr(item, "model_dump") else dict(item)
            raw_id = str(data.get("id") or "").strip() or f"addon_{idx + 1}"
            normalized_addons.append({
                "id": raw_id,
                "name": str(data.get("name") or "").strip(),
                "price": max(0.0, float(data.get("price") or 0)),
                "description": str(data.get("description") or "").strip(),
                "previewStyle": str(data.get("previewStyle") or "custom").strip(),
                "previewNote": str(data.get("previewNote") or "").strip(),
                "imageUrl": str(data.get("imageUrl") or "").strip(),
                "active": bool(data.get("active", True)),
            })
        _upsert_setting(db, "checkout_addons", json.dumps(normalized_addons))

    if capacity_notice is not None:
        cap_data = capacity_notice.model_dump() if hasattr(capacity_notice, "model_dump") else dict(capacity_notice)
        normalized_cap = {
            "enabled": bool(cap_data.get("enabled", False)),
            "title": str(cap_data.get("title") or DEFAULT_CAPACITY_NOTICE["title"]).strip(),
            "message": str(cap_data.get("message") or "").strip(),
        }
        _upsert_setting(db, "capacity_notice", json.dumps(normalized_cap))

    db.commit()
    return get_storefront_config(db)
