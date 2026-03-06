"""
src/api/mock_pos.py
Mock PoS REST API — FastAPI application for Petpooja AI Copilot.
Provides full REST + WebSocket interface for orders, analytics, and revenue intelligence.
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
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, field_validator

load_dotenv()

# ---------------------------------------------------------------------------
# Bootstrap the Python path so we can import src modules
# ---------------------------------------------------------------------------

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from src.pipeline.ingest import (
    build_enriched_menu,
    load_menu,
    load_orders,
    validate_data_quality,
)
from src.engine.revenue_engine import (
    build_upsell_queue,
    classify_menu_items,
    mine_combos,
    recommend_combos,
    generate_price_recommendations,
)

# ---------------------------------------------------------------------------
# In-memory stores
# ---------------------------------------------------------------------------

_menu_df: pd.DataFrame = pd.DataFrame()
_orders_df: pd.DataFrame = pd.DataFrame()
_enriched_menu: pd.DataFrame = pd.DataFrame()
_upsell_queue: list[dict] = []
_combo_recommendations: list[dict] = []
_price_recommendations: list[dict] = []
_kot_store: dict[str, dict] = {}
_live_analytics: dict = {}
_ws_clients: list[WebSocket] = []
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
    title="Petpooja AI Copilot — Mock PoS API",
    description="Revenue Intelligence + Voice Ordering system for Spice Route Kitchen",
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
    """Load data, run Revenue Engine, and cache all outputs."""
    global _menu_df, _orders_df, _enriched_menu, _upsell_queue
    global _combo_recommendations, _price_recommendations, _live_analytics

    data_dir = ROOT / "data"
    print("\n🚀 Starting Spice Route Kitchen AI Copilot...")

    # 1. Load menu & orders
    _menu_df = load_menu(str(data_dir / "menu.csv"))
    _orders_df = load_orders(str(data_dir / "sales.csv"))
    print(f"   ✅ {len(_menu_df)} menu items loaded")
    print(f"   ✅ {_orders_df['order_id'].nunique()} historical orders loaded")

    # 2. Revenue engine pipeline
    _enriched_menu = build_enriched_menu(_menu_df, _orders_df)
    _enriched_menu = classify_menu_items(_enriched_menu)

    print("   ⚙️  Mining association rules...")
    rules_df = mine_combos(_orders_df)
    print(f"   ✅ {len(rules_df)} association rules found")

    _combo_recommendations = recommend_combos(rules_df, _enriched_menu)
    _upsell_queue = build_upsell_queue(_enriched_menu, rules_df)
    _price_recommendations = generate_price_recommendations(_enriched_menu)

    # 3. Pre-compute historical analytics
    _live_analytics = _compute_historical_analytics()

    print(f"   ✅ Upsell queue: {len(_upsell_queue)} items")
    print(
        f"\n✨ Spice Route Kitchen AI Copilot ready. "
        f"{len(_menu_df)} menu items loaded. "
        f"{_orders_df['order_id'].nunique()} historical orders loaded. "
        f"Upsell queue: {len(_upsell_queue)} items."
    )


def _compute_historical_analytics() -> dict:
    top_items = (
        _orders_df.groupby("item_name")["quantity"]
        .sum()
        .sort_values(ascending=False)
        .head(10)
        .reset_index()
    )
    top_list = []
    for _, row in top_items.iterrows():
        cat_row = _menu_df[_menu_df["item_name"] == row["item_name"]]
        cat = cat_row.iloc[0]["category"] if not cat_row.empty else "Unknown"
        top_list.append({
            "item_name": row["item_name"],
            "total_units": int(row["quantity"]),
            "category": cat,
        })

    # Revenue per order (join orders with menu)
    merged = _orders_df.merge(_menu_df[["item_name", "price"]], on="item_name", how="left")
    merged["line_revenue"] = merged["quantity"] * merged["price"].fillna(0)
    order_totals = merged.groupby("order_id")["line_revenue"].sum()
    aov = float(order_totals.mean()) if len(order_totals) else 312.0

    return {
        "historical_top_items": top_list,
        "historical_date_range": "01-Jan-2024 to 31-Mar-2024",
        "baseline_aov_historical": round(aov, 2),
        "total_historical_orders": int(_orders_df["order_id"].nunique()),
    }


# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------


class OrderItem(BaseModel):
    sku_id: str
    item_name: str
    quantity: int
    size: str = "regular"
    spice_level: Optional[str] = None
    unit_price: float
    line_total: float
    modifiers: list[str] = []


class UpsellInfo(BaseModel):
    was_offered: bool
    item_sku: Optional[str] = None
    item_name: Optional[str] = None
    item_price: Optional[float] = None
    was_accepted: bool = False


class OrderCreateRequest(BaseModel):
    order_id: str
    session_id: str
    source: str
    customer_phone: Optional[str] = None
    order_timestamp: str
    language_detected: str = "english"
    items: list[OrderItem]
    subtotal: float
    upsell: Optional[UpsellInfo] = None
    total_value: float
    call_duration_seconds: float = 0
    conversation_turns: int = 0
    confidence_score: float = 1.0


class KOTStatusUpdate(BaseModel):
    status: str

    @field_validator("status")
    @classmethod
    def valid_status(cls, v: str) -> str:
        allowed = {"sent_to_kitchen", "confirmed", "preparing", "ready", "served", "cancelled"}
        if v not in allowed:
            raise ValueError(f"Status must be one of {allowed}")
        return v


# ---------------------------------------------------------------------------
# Helper: prep time
# ---------------------------------------------------------------------------


def _calc_prep_time(items: list[OrderItem]) -> int:
    base = 10
    for item in items:
        m_row = _menu_df[_menu_df["sku_id"] == item.sku_id]
        if not m_row.empty:
            cat = m_row.iloc[0]["category"]
            if cat in ("Main", "Rice"):
                base = max(base, 20)
            elif cat == "Starter":
                base = max(base, 12)
    return base


def _random_suffix(n: int = 4) -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=n))


# ---------------------------------------------------------------------------
# WebSocket manager
# ---------------------------------------------------------------------------


async def _broadcast(payload: dict) -> None:
    dead = []
    for ws in _ws_clients:
        try:
            import json
            await ws.send_text(json.dumps(payload, ensure_ascii=False))
        except Exception:
            dead.append(ws)
    for ws in dead:
        _ws_clients.remove(ws)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.post("/api/v1/orders/create")
async def create_order(order: OrderCreateRequest) -> dict:
    """Accept a structured voice order, validate it, and create a KOT."""
    # Validate SKUs
    known_skus = set(_menu_df["sku_id"].tolist())
    invalid = [i.sku_id for i in order.items if i.sku_id not in known_skus]
    if invalid:
        raise HTTPException(status_code=400, detail=f"Unknown SKU IDs: {invalid}")

    # Recompute total server-side
    computed_total = sum(i.unit_price * i.quantity for i in order.items)
    if order.upsell and order.upsell.was_accepted and order.upsell.item_price:
        computed_total += order.upsell.item_price

    ts = datetime.now().strftime("%Y%m%d%H%M%S")
    kot_id = f"KOT{ts}_{_random_suffix()}"

    items_display = [
        f"{i.quantity}x {i.item_name}"
        + (f" ({i.size.title()}" if i.size != "regular" else "")
        + (f", {i.spice_level.title()})" if i.spice_level else (")" if i.size != "regular" else ""))
        for i in order.items
    ]

    prep_time = _calc_prep_time(order.items)

    kot = {
        "kot_id": kot_id,
        "order_id": order.order_id,
        "items": [i.model_dump() for i in order.items],
        "items_display": items_display,
        "created_at": datetime.now().isoformat(),
        "status": "sent_to_kitchen",
        "estimated_prep_minutes": prep_time,
        "language_detected": order.language_detected,
        "total_value": round(computed_total, 2),
        "upsell_accepted": order.upsell.was_accepted if order.upsell else False,
        "confidence_score": order.confidence_score,
    }
    _kot_store[kot_id] = kot

    # Update live analytics
    _session_analytics["orders_today"] += 1
    _session_analytics["revenue_today"] += computed_total
    lang = order.language_detected
    _session_analytics["language_counts"][lang] = (
        _session_analytics["language_counts"].get(lang, 0) + 1
    )
    hour_str = datetime.now().strftime("%-H") if os.name != "nt" else str(datetime.now().hour)
    _session_analytics["orders_by_hour"][hour_str] = (
        _session_analytics["orders_by_hour"].get(hour_str, 0) + 1
    )
    if order.upsell and order.upsell.was_offered:
        _session_analytics["upsell_offers"] += 1
        if order.upsell.was_accepted:
            _session_analytics["upsell_accepted"] += 1

    # Broadcast to dashboard
    await _broadcast({
        "event": "new_order",
        "kot_id": kot_id,
        "order_id": order.order_id,
        "order_value": round(computed_total, 2),
        "items_count": len(order.items),
        "items_display": items_display,
        "upsell_accepted": order.upsell.was_accepted if order.upsell else False,
        "language": order.language_detected,
        "timestamp": datetime.now().isoformat(),
    })

    return {
        "success": True,
        "kot_id": kot_id,
        "order_id": order.order_id,
        "status": "sent_to_kitchen",
        "estimated_prep_minutes": prep_time,
        "message": f"Order confirmed. {len(order.items)} items sent to kitchen.",
    }


@app.get("/api/v1/orders")
def list_orders(date: Optional[str] = None, status: Optional[str] = None) -> dict:
    """List all KOTs with optional filters."""
    kots = list(_kot_store.values())
    if date and date == "today":
        today = datetime.now().strftime("%Y-%m-%d")
        kots = [k for k in kots if k["created_at"].startswith(today)]
    if status:
        kots = [k for k in kots if k["status"] == status]
    return {"kots": kots, "count": len(kots)}


@app.get("/api/v1/orders/{kot_id}")
def get_order(kot_id: str) -> dict:
    """Get a single KOT by ID."""
    if kot_id not in _kot_store:
        raise HTTPException(status_code=404, detail="KOT not found")
    return _kot_store[kot_id]


@app.patch("/api/v1/orders/{kot_id}/status")
def update_order_status(kot_id: str, body: KOTStatusUpdate) -> dict:
    """Update a KOT's status (sent_to_kitchen → preparing → ready → served)."""
    if kot_id not in _kot_store:
        raise HTTPException(status_code=404, detail="KOT not found")
    _kot_store[kot_id]["status"] = body.status
    _kot_store[kot_id]["updated_at"] = datetime.now().isoformat()
    return {"success": True, "kot_id": kot_id, "new_status": body.status}


@app.get("/api/v1/menu")
def get_menu() -> dict:
    """Return the full enriched menu."""
    menu_records = _enriched_menu.copy()
    # Convert list columns to JSON-serialisable format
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
    """Return live + historical analytics for the dashboard."""
    total_today = _session_analytics["orders_today"]
    revenue_today = round(_session_analytics["revenue_today"], 2)
    aov_live = round(revenue_today / total_today, 2) if total_today else 0.0
    upsell_offers = _session_analytics["upsell_offers"]
    upsell_accepted = _session_analytics["upsell_accepted"]

    # Historical top items from precomputed analytics
    historical = _live_analytics.get("historical_top_items", [])

    # Top items today (from KOT store)
    today_items: dict[str, int] = {}
    for kot in _kot_store.values():
        for item in kot.get("items", []):
            name = item.get("item_name", "")
            today_items[name] = today_items.get(name, 0) + item.get("quantity", 1)
    top_today = sorted(today_items.items(), key=lambda x: x[1], reverse=True)[:5]

    return {
        "total_orders_today": total_today,
        "total_revenue_today": revenue_today,
        "average_order_value": aov_live,
        "baseline_aov_historical": _live_analytics.get("baseline_aov_historical", 312.0),
        "upsell_offers_made": upsell_offers,
        "upsell_accepted": upsell_accepted,
        "upsell_acceptance_rate": round(upsell_accepted / upsell_offers, 3) if upsell_offers else 0.0,
        "top_items_today": [{"item_name": k, "total_units": v} for k, v in top_today],
        "orders_by_hour": _session_analytics["orders_by_hour"],
        "language_breakdown": _session_analytics["language_counts"],
        "historical_top_items": historical[:10],
        "historical_date_range": _live_analytics.get("historical_date_range", ""),
    }


@app.get("/api/v1/revenue/menu-classification")
def menu_classification() -> dict:
    """Return enriched menu with quadrant labels and margins."""
    df = _enriched_menu.copy()
    for col in ["spice_levels_available", "available_sizes"]:
        if col in df.columns:
            df[col] = df[col].apply(lambda x: x if isinstance(x, list) else [x])
    return {
        "items": df.fillna("").to_dict(orient="records"),
        "total": len(df),
        "quadrant_summary": df["quadrant"].value_counts().to_dict() if "quadrant" in df.columns else {},
    }


@app.get("/api/v1/revenue/combos")
def get_combos() -> dict:
    """Return top combo recommendations."""
    return {"combos": _combo_recommendations, "total": len(_combo_recommendations)}


@app.get("/api/v1/revenue/upsell-queue")
def get_upsell_queue() -> dict:
    """Return the ranked upsell priority queue."""
    return {"upsell_queue": _upsell_queue, "total": len(_upsell_queue)}


@app.get("/api/v1/revenue/price-recommendations")
def get_price_recommendations() -> dict:
    """Return strategic pricing recommendations."""
    return {"recommendations": _price_recommendations, "total": len(_price_recommendations)}


# ---------------------------------------------------------------------------
# Voice Order endpoint — accepts transcript text, runs full pipeline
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


@app.post("/api/v1/voice/parse")
async def voice_parse_only(req: VoiceOrderRequest) -> dict:
    """
    NLU-only parse: transcript → items with quantities and prices.
    Does NOT create a KOT. Used by the customer kiosk to populate the cart.
    """
    from src.voice.copilot import parse_order_intent, detect_language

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
        sku        = it.get("sku_id", "")
        unit_price = float(price_map.get(sku, 0))
        qty        = int(it.get("quantity", 1))
        items_out.append({
            "sku_id":      sku,
            "item_name":   it.get("name", it.get("item_name", "")),
            "quantity":    qty,
            "size":        it.get("size", "regular"),
            "unit_price":  unit_price,
            "line_total":  round(unit_price * qty, 2),
        })

    return {
        "success":       True,
        "intent":        intent,
        "language":      lang,
        "ambiguities":   ambiguities,
        "response_text": parsed.get("response_text", ""),
        "items":         items_out,
    }


@app.post("/api/v1/voice/order")
async def voice_order_from_transcript(req: VoiceOrderRequest) -> dict:

    """
    Full pipeline: transcript → NLU → item mapping → upsell check → KOT creation.
    Called by the React browser panel and optionally by external clients.
    """
    from src.voice.copilot import parse_order_intent, detect_language, should_fire_upsell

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
    cat_map   = dict(zip(_enriched_menu["item_name"], _enriched_menu["category"]))
    order_items = []
    subtotal = 0.0
    for it in items_raw:
        sku        = it.get("sku_id", "")
        unit_price = float(price_map.get(sku, 0))
        qty        = int(it.get("quantity", 1))
        line       = unit_price * qty
        subtotal  += line
        order_items.append({
            "sku_id":      sku,
            "item_name":   it.get("name", it.get("item_name", "")),
            "quantity":    qty,
            "size":        it.get("size", "regular"),
            "spice_level": it.get("spice_level"),
            "unit_price":  unit_price,
            "line_total":  line,
            "modifiers":   [],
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

    # 5. Create order immediately (upsell can be added via separate call if needed)
    from uuid import uuid4
    session_id = req.session_id or f"SESS_MIC_{uuid4().hex[:8]}"
    now = datetime.now()
    order_id = f"ORD_MIC_{now.strftime('%Y%m%d%H%M%S')}"

    # Validate SKUs
    known_skus = set(_menu_df["sku_id"].tolist())
    invalid    = [i["sku_id"] for i in order_items if i["sku_id"] and i["sku_id"] not in known_skus]

    # Build KOT right away (upsell pending)
    ts     = now.strftime("%Y%m%d%H%M%S")
    kot_id = f"KOT{ts}_{_random_suffix()}"

    items_display = [
        f"{i['quantity']}x {i['item_name']}"
        + (f" ({i['size'].title()})" if i["size"] != "regular" else "")
        for i in order_items
    ]

    kot = {
        "kot_id":               kot_id,
        "order_id":             order_id,
        "items":                order_items,
        "items_display":        items_display,
        "created_at":           now.isoformat(),
        "status":               "sent_to_kitchen",
        "estimated_prep_minutes": 15,
        "language_detected":    lang,
        "total_value":          round(subtotal, 2),
        "upsell_accepted":      False,
        "confidence_score":     0.93,
    }
    _kot_store[kot_id] = kot

    # Update analytics
    _session_analytics["orders_today"] += 1
    _session_analytics["revenue_today"] += subtotal
    _session_analytics["language_counts"][lang] = (
        _session_analytics["language_counts"].get(lang, 0) + 1
    )
    hour_str = str(now.hour)
    _session_analytics["orders_by_hour"][hour_str] = (
        _session_analytics["orders_by_hour"].get(hour_str, 0) + 1
    )

    if upsell_item:
        _session_analytics["upsell_offers"] += 1

    # Broadcast to dashboard WebSocket
    await _broadcast({
        "event":         "new_order",
        "kot_id":        kot_id,
        "order_id":      order_id,
        "order_value":   round(subtotal, 2),
        "items_count":   len(order_items),
        "items_display": items_display,
        "upsell_accepted": False,
        "language":      lang,
        "timestamp":     now.isoformat(),
    })

    return {
        "success":       True,
        "intent":        intent,
        "ambiguities":   ambiguities,
        "response_text": parsed.get("response_text", "Order placed!"),
        "language":      lang,
        "kot_id":        kot_id,
        "order_id":      order_id,
        "order": {
            "items":       order_items,
            "subtotal":    round(subtotal, 2),
            "total_value": round(subtotal, 2),
        },
        "upsell": {
            "available":    upsell_item is not None,
            "item":         upsell_item,
            "prompt_key":   f"upsell_prompt_{lang}" if upsell_item else None,
            "prompt_text":  upsell_item.get(f"upsell_prompt_{lang}", upsell_item.get("upsell_prompt_english", "")) if upsell_item else None,
        },
    }


@app.post("/api/v1/voice/accept-upsell")
async def accept_upsell(req: UpsellResponseRequest) -> dict:
    """Accept an upsell item and add it to an existing KOT."""
    upsell = req.pending_upsell
    if not upsell or not req.accepted:
        return {"success": True, "message": "Upsell declined"}

    # Find the KOT matching this session
    matching_kot = next(
        (k for k in reversed(list(_kot_store.values()))
         if req.session_id and req.session_id in k.get("order_id", "")),
        None,
    )

    upsell_price = float(upsell.get("price", 0))
    upsell_name  = upsell.get("item_name", "")

    if matching_kot:
        matching_kot["total_value"] = round(matching_kot["total_value"] + upsell_price, 2)
        matching_kot["upsell_accepted"] = True
        matching_kot["items"].append({
            "sku_id":      upsell.get("sku_id", ""),
            "item_name":   upsell_name,
            "quantity":    1,
            "size":        "regular",
            "spice_level": None,
            "unit_price":  upsell_price,
            "line_total":  upsell_price,
            "modifiers":   [],
        })
        matching_kot["items_display"].append(f"1x {upsell_name} (Upsell)")

    _session_analytics["upsell_accepted"] += 1
    _session_analytics["revenue_today"]   += upsell_price

    await _broadcast({
        "event":         "upsell_accepted",
        "upsell_item":   upsell_name,
        "upsell_price":  upsell_price,
        "kot_id":        matching_kot["kot_id"] if matching_kot else "",
        "timestamp":     datetime.now().isoformat(),
    })

    return {
        "success":     True,
        "message":     f"{upsell_name} added to your order!",
        "upsell_price": upsell_price,
    }




# ---------------------------------------------------------------------------
# WebSocket endpoint
# ---------------------------------------------------------------------------


@app.websocket("/ws/orders")
async def websocket_orders(websocket: WebSocket) -> None:
    """Real-time WebSocket for dashboard updates."""
    await websocket.accept()
    _ws_clients.append(websocket)
    try:
        while True:
            await websocket.receive_text()  # keep-alive
    except WebSocketDisconnect:
        if websocket in _ws_clients:
            _ws_clients.remove(websocket)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


if __name__ == "__main__":
    uvicorn.run(
        "src.api.mock_pos:app",
        host=os.getenv("API_HOST", "0.0.0.0"),
        port=int(os.getenv("API_PORT", "8000")),
        reload=True,
    )
