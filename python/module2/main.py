"""
FastAPI Service 2 — Voice Intent Parser (Port 8002)
Handles voice ordering: NLU parsing, item matching, upsell logic, order creation.
Reads menu_items and combo_rules from MongoDB, uses copilot.py for NLU.
"""

from __future__ import annotations

import os
import random
import string
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

import pandas as pd
import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pymongo import MongoClient

# Load shared .env from project root
ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")

# Add current dir to path for local imports
sys.path.insert(0, str(Path(__file__).resolve().parent))

# Add module1 dir for shared pipeline imports
MODULE1_DIR = Path(__file__).resolve().parent.parent / "module1"
sys.path.append(str(MODULE1_DIR))

from copilot import parse_order_intent, detect_language, should_fire_upsell
from ingest import build_enriched_menu, load_menu, load_orders
from revenue_engine import classify_menu_items, mine_combos, build_upsell_queue

# ---------------------------------------------------------------------------
# MongoDB connection
# ---------------------------------------------------------------------------

MONGO_URI = os.getenv("MONGO_URI", "mongodb://127.0.0.1:27017/petpooja_db")
DB_NAME = MONGO_URI.rsplit("/", 1)[-1] if "/" in MONGO_URI else "petpooja_db"

mongo_client: MongoClient = None
db = None

# ---------------------------------------------------------------------------
# In-memory caches (refreshed on startup and periodically)
# ---------------------------------------------------------------------------

_enriched_menu: pd.DataFrame = pd.DataFrame()
_upsell_queue: list[dict] = []
_kot_store: dict[str, dict] = {}
_session_analytics: dict = {
    "orders_today": 0,
    "revenue_today": 0.0,
    "upsell_offers": 0,
    "upsell_accepted": 0,
    "language_counts": {"english": 0, "hindi": 0, "hinglish": 0},
    "orders_by_hour": {},
}

# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------

app = FastAPI(
    title="Petpooja AI Copilot — Voice Intent Parser",
    description="Voice ordering: NLU parsing, item matching, upsell injection, order creation",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Startup
# ---------------------------------------------------------------------------


@app.on_event("startup")
async def startup_event() -> None:
    """Connect to MongoDB, load menu data, build upsell queue."""
    global mongo_client, db, _enriched_menu, _upsell_queue

    mongo_client = MongoClient(MONGO_URI)
    db = mongo_client[DB_NAME]
    print(f"\n🎙 Voice Intent Parser starting...")
    print(f"   📦 MongoDB: {MONGO_URI}")

    # Load data from CSV files
    data_dir = ROOT / "data"
    menu_csv = data_dir / "menu.csv"
    sales_csv = data_dir / "sales.csv"

    if menu_csv.exists() and sales_csv.exists():
        menu_df = load_menu(str(menu_csv))
        orders_df = load_orders(str(sales_csv))
        _enriched_menu = build_enriched_menu(menu_df, orders_df)
        _enriched_menu = classify_menu_items(_enriched_menu)

        rules_df = mine_combos(orders_df)
        _upsell_queue = build_upsell_queue(_enriched_menu, rules_df)

        print(f"   ✅ {len(_enriched_menu)} menu items loaded")
        print(f"   ✅ {len(_upsell_queue)} upsell queue items")
    else:
        print(f"   ⚠️  CSV files not found at {data_dir}")

    # Also try loading upsell rules from MongoDB (written by FastAPI Module 1)
    try:
        upsell_docs = list(db["upsell_suggestions"].find({}, {"_id": 0}))
        if upsell_docs:
            _upsell_queue = upsell_docs
            print(f"   ✅ Loaded {len(upsell_docs)} upsell items from MongoDB")
    except Exception as e:
        print(f"   ⚠️  Could not load upsell from MongoDB: {e}")

    print(f"\n✨ Voice Intent Parser ready on port 8002")


# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------


class VoiceOrderRequest(BaseModel):
    transcript: str
    language: str = "auto"
    session_id: Optional[str] = None
    customer_phone: Optional[str] = None


class UpsellResponseRequest(BaseModel):
    session_id: str
    accepted: bool
    pending_upsell: dict


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _random_suffix(n: int = 4) -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=n))


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.post("/api/v1/voice/parse")
async def voice_parse_only(req: VoiceOrderRequest) -> dict:
    """NLU-only parse: transcript → items with quantities and prices."""
    if _enriched_menu.empty:
        raise HTTPException(status_code=503, detail="Menu data not loaded yet")

    lang = req.language if req.language != "auto" else detect_language(req.transcript)
    parsed = parse_order_intent(req.transcript, _enriched_menu, lang, [])
    intent = parsed.get("intent", "unclear")
    items_raw = parsed.get("items", [])
    ambiguities = parsed.get("ambiguities", [])

    if intent == "unclear" or not items_raw:
        return {
            "success": False,
            "intent": intent,
            "ambiguities": ambiguities,
            "response_text": parsed.get("response_text", "Could not understand the order."),
            "items": [],
        }

    price_map = dict(zip(_enriched_menu["sku_id"], _enriched_menu["price"]))
    items_out = []
    for it in items_raw:
        sku = it.get("sku_id", "")
        unit_price = float(price_map.get(sku, 0))
        qty = int(it.get("quantity", 1))
        items_out.append({
            "sku_id": sku,
            "item_name": it.get("name", it.get("item_name", "")),
            "quantity": qty,
            "size": it.get("size", "regular"),
            "unit_price": unit_price,
            "line_total": round(unit_price * qty, 2),
        })

    return {
        "success": True,
        "intent": intent,
        "language": lang,
        "ambiguities": ambiguities,
        "response_text": parsed.get("response_text", ""),
        "items": items_out,
    }


@app.post("/api/v1/voice/order")
async def voice_order_from_transcript(req: VoiceOrderRequest) -> dict:
    """Full pipeline: transcript → NLU → item mapping → upsell check → KOT creation."""
    if _enriched_menu.empty:
        raise HTTPException(status_code=503, detail="Menu data not loaded yet")

    # 1. Language detection
    lang = req.language if req.language != "auto" else detect_language(req.transcript)

    # 2. NLU intent parsing
    parsed = parse_order_intent(req.transcript, _enriched_menu, lang, [])
    intent = parsed.get("intent", "unclear")
    items_raw = parsed.get("items", [])
    ambiguities = parsed.get("ambiguities", [])

    if intent == "unclear" or not items_raw:
        return {
            "success": False,
            "intent": intent,
            "ambiguities": ambiguities,
            "response_text": parsed.get("response_text", "Could not understand the order."),
            "order": None,
            "upsell": None,
        }

    # 3. Build order items
    price_map = dict(zip(_enriched_menu["sku_id"], _enriched_menu["price"]))
    cat_map = dict(zip(_enriched_menu["item_name"], _enriched_menu["category"]))
    order_items = []
    subtotal = 0.0
    for it in items_raw:
        sku = it.get("sku_id", "")
        unit_price = float(price_map.get(sku, 0))
        qty = int(it.get("quantity", 1))
        line = unit_price * qty
        subtotal += line
        order_items.append({
            "sku_id": sku,
            "item_name": it.get("name", it.get("item_name", "")),
            "quantity": qty,
            "size": it.get("size", "regular"),
            "spice_level": it.get("spice_level"),
            "unit_price": unit_price,
            "line_total": line,
            "modifiers": [],
        })

    # 4. Upsell check
    upsell_candidates = [
        {
            "name": i.get("name", i.get("item_name", "")),
            "category": cat_map.get(i.get("name", i.get("item_name", "")), ""),
            "unit_price": float(price_map.get(i.get("sku_id", ""), 0)),
            "quantity": i.get("quantity", 1),
        }
        for i in items_raw
    ]
    upsell_item = should_fire_upsell(upsell_candidates, _upsell_queue, {"upsell_fired": False})

    # 5. Create KOT
    now = datetime.now()
    utcnow = datetime.utcnow()
    session_id = req.session_id or f"SESS_MIC_{_random_suffix(8)}"
    order_id = f"ORD_MIC_{now.strftime('%Y%m%d%H%M%S')}"
    kot_id = f"KOT{now.strftime('%Y%m%d%H%M%S')}_{_random_suffix()}"

    items_display = [
        f"{i['quantity']}x {i['item_name']}"
        + (f" ({i['size'].title()})" if i["size"] != "regular" else "")
        for i in order_items
    ]

    kot = {
        "kot_id": kot_id,
        "order_id": order_id,
        "items": order_items,
        "items_display": items_display,
        "created_at": now.isoformat(),
        "status": "pending",
        "estimated_prep_minutes": 15,
        "language_detected": lang,
        "total_value": round(subtotal, 2),
        "upsell_accepted": False,
        "confidence_score": 0.93,
    }
    _kot_store[kot_id] = kot

    # Update session analytics
    _session_analytics["orders_today"] += 1
    _session_analytics["revenue_today"] += subtotal
    _session_analytics["language_counts"][lang] = (
        _session_analytics["language_counts"].get(lang, 0) + 1
    )

    if upsell_item:
        _session_analytics["upsell_offers"] += 1

    # Save order to MongoDB
    try:
        # Get next order number exactly like Mongoose Counter
        counter = db["counters"].find_one_and_update(
            {"id": "orderNumber"},
            {"$inc": {"seq": 1}},
            upsert=True,
            return_document=True
        )
        order_number = counter.get("seq", 1) if counter else 1

        db["orders"].insert_one({
            "orderNumber": order_number,
            "tableNumber": "Takeaway",
            "order_id": order_id,
            "session_id": session_id,
            "source": "voice",
            "kot_id": kot_id,
            "language_detected": lang,
            "items": order_items,
            "subtotal": round(subtotal, 2),
            "total_value": round(subtotal, 2),
            "status": "pending",
            "confidence_score": 0.93,
            "createdAt": utcnow,
            "updatedAt": utcnow,
        })
    except Exception as e:
        print(f"⚠️  Could not save order to MongoDB: {e}")

    return {
        "success": True,
        "intent": intent,
        "ambiguities": ambiguities,
        "response_text": parsed.get("response_text", "Order placed!"),
        "language": lang,
        "kot_id": kot_id,
        "order_id": order_id,
        "order": {
            "items": order_items,
            "subtotal": round(subtotal, 2),
            "total_value": round(subtotal, 2),
        },
        "upsell": {
            "available": upsell_item is not None,
            "item": upsell_item,
            "prompt_key": f"upsell_prompt_{lang}" if upsell_item else None,
            "prompt_text": upsell_item.get(f"upsell_prompt_{lang}", upsell_item.get("upsell_prompt_english", "")) if upsell_item else None,
        },
    }


@app.post("/api/v1/voice/accept-upsell")
async def accept_upsell(req: UpsellResponseRequest) -> dict:
    """Accept an upsell item and add it to an existing KOT."""
    upsell = req.pending_upsell
    if not upsell or not req.accepted:
        return {"success": True, "message": "Upsell declined"}

    # Find matching KOT
    matching_kot = next(
        (k for k in reversed(list(_kot_store.values()))
         if req.session_id and req.session_id in k.get("order_id", "")),
        None,
    )

    upsell_price = float(upsell.get("price", 0))
    upsell_name = upsell.get("item_name", "")

    if matching_kot:
        matching_kot["total_value"] = round(matching_kot["total_value"] + upsell_price, 2)
        matching_kot["upsell_accepted"] = True
        matching_kot["items"].append({
            "sku_id": upsell.get("sku_id", ""),
            "item_name": upsell_name,
            "quantity": 1,
            "size": "regular",
            "spice_level": None,
            "unit_price": upsell_price,
            "line_total": upsell_price,
            "modifiers": [],
        })
        matching_kot["items_display"].append(f"1x {upsell_name} (Upsell)")

    _session_analytics["upsell_accepted"] += 1
    _session_analytics["revenue_today"] += upsell_price

    return {
        "success": True,
        "message": f"{upsell_name} added to your order!",
        "upsell_price": upsell_price,
    }


@app.get("/api/v1/menu")
def get_menu() -> dict:
    """Return the full enriched menu."""
    if _enriched_menu.empty:
        return {"menu": [], "total_items": 0}

    menu_records = _enriched_menu.copy()
    for col in ["spice_levels_available", "available_sizes"]:
        if col in menu_records.columns:
            menu_records[col] = menu_records[col].apply(
                lambda x: x if isinstance(x, list) else [x]
            )
    return {
        "menu": menu_records.fillna("").to_dict(orient="records"),
        "total_items": len(menu_records),
    }


@app.get("/api/v1/analytics/summary")
def analytics_summary() -> dict:
    """Return live session analytics."""
    total_today = _session_analytics["orders_today"]
    revenue_today = round(_session_analytics["revenue_today"], 2)
    aov_live = round(revenue_today / total_today, 2) if total_today else 0.0
    upsell_offers = _session_analytics["upsell_offers"]
    upsell_accepted = _session_analytics["upsell_accepted"]

    return {
        "total_orders_today": total_today,
        "total_revenue_today": revenue_today,
        "average_order_value": aov_live,
        "upsell_offers_made": upsell_offers,
        "upsell_accepted": upsell_accepted,
        "upsell_acceptance_rate": round(upsell_accepted / upsell_offers, 3) if upsell_offers else 0.0,
        "orders_by_hour": _session_analytics["orders_by_hour"],
        "language_breakdown": _session_analytics["language_counts"],
    }


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "voice-intent-parser", "port": 8002}


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8002,
        reload=True,
    )
