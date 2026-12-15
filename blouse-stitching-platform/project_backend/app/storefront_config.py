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

DEFAULT_STUDIO_CONFIG: Dict[str, Any] = {
    "basePrice": 1200.0,
    "paddingPrice": 250.0,
    "pipingPrice": 150.0,
    "frontNeckOptions": [
        {"id": "sweetheart", "name": "Sweetheart Neck", "label": "Sweetheart Neck", "price": 150.0, "desc": "Heart-shaped front cut — popular for party & bridal blouses", "previewStyle": "Sweetheart Neck", "active": True},
        {"id": "boat", "name": "Royal Boat Neck", "label": "Boat Neck", "price": 120.0, "desc": "Wide high neck — neat modern look for silk sarees", "previewStyle": "Royal Boat Neck", "active": True},
        {"id": "round", "name": "Classic Deep Round", "label": "Simple Round Neck", "price": 0.0, "desc": "Comfortable regular round neck for everyday wear", "previewStyle": "Classic Deep Round", "active": True},
        {"id": "deep_v", "name": "Deep V Plunge", "label": "V-Neck", "price": 100.0, "desc": "Clean V-shaped cut that looks sleek and flattering", "previewStyle": "Deep V Plunge", "active": True},
        {"id": "queen_anne", "name": "Queen Anne Cut", "label": "Queen Anne Neck", "price": 220.0, "desc": "Wide collar-shoulder front cut with a graceful look", "previewStyle": "Queen Anne Cut", "active": True},
        {"id": "mandarin", "name": "High Mandarin Collar", "label": "Collar Neck", "price": 250.0, "desc": "Closed high collar with neat front hook opening", "previewStyle": "High Mandarin Collar", "active": True},
    ],
    "backDesignOptions": [
        {"id": "deep_dori", "name": "Deep Back with Dori & Tassels", "label": "Deep U-Back with Dori", "price": 200.0, "desc": "Deep U back tied with matching dori strings & tassels", "previewStyle": "Deep Back with Dori & Tassels", "active": True},
        {"id": "multi_strings", "name": "Backless with Multi-Strings", "label": "Multi-String Tie Back", "price": 350.0, "desc": "Stylish criss-cross tie strings with firm side support", "previewStyle": "Backless with Multi-Strings", "active": True},
        {"id": "lotus_drop", "name": "Lotus / Drop Cutout", "label": "Drop / Leaf Cutout", "price": 300.0, "desc": "Teardrop or temple-shaped cutout at the center back", "previewStyle": "Lotus / Drop Cutout", "active": True},
        {"id": "potli", "name": "Potli Button Row", "label": "Back Potli Buttons", "price": 250.0, "desc": "Handmade matching cloth buttons running down the back", "previewStyle": "Potli Button Row", "active": True},
        {"id": "keyhole", "name": "Keyhole Window with Button", "label": "Keyhole Back", "price": 180.0, "desc": "Small neat keyhole opening with a top button closure", "previewStyle": "Keyhole Window with Button", "active": True},
        {"id": "modest_u", "name": "Classic Modest U", "label": "Simple Round U-Back", "price": 0.0, "desc": "Standard comfortable 7–8 inch back depth", "previewStyle": "Classic Modest U", "active": True},
    ],
    "sleeveOptions": [
        {"id": "elbow", "name": "Elbow Length with Border", "label": "Elbow Length (10–11\")", "price": 200.0, "desc": "Covers till the elbow — shows off saree borders nicely", "previewStyle": "Elbow Length with Border", "active": True},
        {"id": "short", "name": "Classic Short Sleeves (5\")", "label": "Short Sleeves (5\")", "price": 80.0, "desc": "Traditional short sleeve with clean hem stitching", "previewStyle": "Classic Short Sleeves (5\")", "active": True},
        {"id": "sleeveless", "name": "Sleeveless / Wide Straps", "label": "Sleeveless", "price": 0.0, "desc": "Clean sleeveless finish with neat inside piping", "previewStyle": "Sleeveless / Wide Straps", "active": True},
        {"id": "puff", "name": "Puff / Princess Balloon Sleeves", "label": "Puff Sleeves", "price": 320.0, "desc": "Soft pleated puff sleeves with comfortable cuff", "previewStyle": "Puff / Princess Balloon Sleeves", "active": True},
        {"id": "full", "name": "Full Length Sheer Sleeves", "label": "Full Sleeves", "price": 400.0, "desc": "Long sleeves down to the wrist for festive sarees", "previewStyle": "Full Length Sheer Sleeves", "active": True},
    ],
    "fabricOptions": [
        {"id": "Kanjeevaram / Banarasi Silk", "label": "Kanjeevaram / Pattu Silk", "note": "Wedding & heavy silk sarees", "color": "#8B2635", "price": 0.0, "active": True},
        {"id": "Raw Silk / Chanderi", "label": "Raw Silk / Chanderi", "note": "Crisp festive silk cloth", "color": "#9D174D", "price": 0.0, "active": True},
        {"id": "Pure Organza / Tissue Silk", "label": "Organza / Tissue / Net", "note": "Light & sheer party fabric", "color": "#3730A3", "price": 0.0, "active": True},
        {"id": "Velvet with Zari Borders", "label": "Velvet", "note": "Soft thick fabric for receptions", "color": "#1F2937", "price": 0.0, "active": True},
        {"id": "Handloom Cotton / Linen", "label": "Cotton / Linen", "note": "Breathable everyday comfort", "color": "#065F46", "price": 0.0, "active": True},
    ],
    "extraRequirements": [
        {"id": "req_lace", "label": "Delicate Lace / Border Finish", "price": 180.0, "desc": "Matching gold/silver lace edging along sleeves & back", "active": True},
        {"id": "req_side_zip", "label": "Concealed Side Zip Closure", "price": 120.0, "desc": "Invisible side zipper instead of standard front/back hooks", "active": True},
    ],
}


def _upsert_setting(db: Session, key: str, raw_value: str) -> None:
    row = db.query(models.StoreSetting).filter(models.StoreSetting.key == key).first()
    if not row:
        db.add(models.StoreSetting(key=key, value=raw_value))
    else:
        row.value = raw_value


def _normalize_style_list(raw_list: Any, fallback: List[Dict[str, Any]], prefix: str) -> List[Dict[str, Any]]:
    if not isinstance(raw_list, list):
        return [dict(item) for item in fallback]
    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_list):
        data = item.model_dump() if hasattr(item, "model_dump") else (item if isinstance(item, dict) else {})
        label = str(data.get("label") or data.get("name") or "").strip()
        if not label:
            continue
        name = str(data.get("name") or label).strip()
        item_id = str(data.get("id") or f"{prefix}_{idx + 1}").strip()
        cleaned.append({
            "id": item_id,
            "name": name,
            "label": label,
            "price": max(0.0, float(data.get("price") or 0.0)),
            "desc": str(data.get("desc") or "").strip(),
            "previewStyle": str(data.get("previewStyle") or name).strip(),
            "active": bool(data.get("active", True)),
        })
    return cleaned


def _normalize_fabric_list(raw_list: Any, fallback: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not isinstance(raw_list, list):
        return [dict(item) for item in fallback]
    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_list):
        data = item.model_dump() if hasattr(item, "model_dump") else (item if isinstance(item, dict) else {})
        label = str(data.get("label") or "").strip()
        if not label:
            continue
        item_id = str(data.get("id") or label or f"fabric_{idx + 1}").strip()
        cleaned.append({
            "id": item_id,
            "label": label,
            "note": str(data.get("note") or "").strip(),
            "color": str(data.get("color") or "#8B2635").strip(),
            "price": max(0.0, float(data.get("price") or 0.0)),
            "active": bool(data.get("active", True)),
        })
    return cleaned


def _normalize_extra_requirements(raw_list: Any, fallback: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not isinstance(raw_list, list):
        return [dict(item) for item in fallback]
    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_list):
        data = item.model_dump() if hasattr(item, "model_dump") else (item if isinstance(item, dict) else {})
        label = str(data.get("label") or data.get("name") or "").strip()
        if not label:
            continue
        item_id = str(data.get("id") or f"req_{idx + 1}").strip()
        cleaned.append({
            "id": item_id,
            "label": label,
            "price": max(0.0, float(data.get("price") or 0.0)),
            "desc": str(data.get("desc") or "").strip(),
            "active": bool(data.get("active", True)),
        })
    return cleaned


def _normalize_studio_config(raw: Any) -> Dict[str, Any]:
    if not isinstance(raw, dict):
        raw = raw.model_dump() if hasattr(raw, "model_dump") else {}
    return {
        "basePrice": max(0.0, float(raw.get("basePrice") if raw.get("basePrice") is not None else DEFAULT_STUDIO_CONFIG["basePrice"])),
        "paddingPrice": max(0.0, float(raw.get("paddingPrice") if raw.get("paddingPrice") is not None else DEFAULT_STUDIO_CONFIG["paddingPrice"])),
        "pipingPrice": max(0.0, float(raw.get("pipingPrice") if raw.get("pipingPrice") is not None else DEFAULT_STUDIO_CONFIG["pipingPrice"])),
        "frontNeckOptions": _normalize_style_list(raw.get("frontNeckOptions"), DEFAULT_STUDIO_CONFIG["frontNeckOptions"], "front"),
        "backDesignOptions": _normalize_style_list(raw.get("backDesignOptions"), DEFAULT_STUDIO_CONFIG["backDesignOptions"], "back"),
        "sleeveOptions": _normalize_style_list(raw.get("sleeveOptions"), DEFAULT_STUDIO_CONFIG["sleeveOptions"], "sleeve"),
        "fabricOptions": _normalize_fabric_list(raw.get("fabricOptions"), DEFAULT_STUDIO_CONFIG["fabricOptions"]),
        "extraRequirements": _normalize_extra_requirements(raw.get("extraRequirements"), DEFAULT_STUDIO_CONFIG["extraRequirements"]),
    }


def get_storefront_config(db: Session) -> Dict[str, Any]:
    addons = [dict(item) for item in DEFAULT_CHECKOUT_ADDONS]
    capacity = dict(DEFAULT_CAPACITY_NOTICE)
    studio_config = _normalize_studio_config(DEFAULT_STUDIO_CONFIG)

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

    studio_row = db.query(models.StoreSetting).filter(models.StoreSetting.key == "studio_config").first()
    if studio_row and (studio_row.value or "").strip():
        try:
            parsed_studio = json.loads(studio_row.value)
            if isinstance(parsed_studio, dict):
                studio_config = _normalize_studio_config(parsed_studio)
        except Exception:
            pass

    return {"addons": addons, "capacityNotice": capacity, "studioConfig": studio_config}


def save_storefront_config(
    db: Session,
    addons: Any = None,
    capacity_notice: Any = None,
    studio_config: Any = None,
) -> Dict[str, Any]:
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

    if studio_config is not None:
        normalized_studio = _normalize_studio_config(studio_config)
        _upsert_setting(db, "studio_config", json.dumps(normalized_studio))

    db.commit()
    return get_storefront_config(db)
