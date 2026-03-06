"""
FastAPI Service 1 — Analytics Engine (Port 8001)
Handles revenue intelligence: menu classification, combo mining, price recommendations.
Reads from MongoDB, runs analytics pipeline, writes results back.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pandas as pd
import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pymongo import MongoClient

# Load shared .env from project root
ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")

# Add current dir to path for local imports
sys.path.insert(0, str(Path(__file__).resolve().parent))

from ingest import (
    build_enriched_menu,
    load_menu,
    load_orders,
    calculate_margins,
    calculate_sales_velocity,
)
from revenue_engine import (
    build_upsell_queue,
    classify_menu_items,
    mine_combos,
    recommend_combos,
    generate_price_recommendations,
)

# ---------------------------------------------------------------------------
# MongoDB connection
# ---------------------------------------------------------------------------

MONGO_URI = os.getenv("MONGO_URI", "mongodb://127.0.0.1:27017/petpooja_db")
DB_NAME = MONGO_URI.rsplit("/", 1)[-1] if "/" in MONGO_URI else "petpooja_db"

mongo_client: MongoClient = None
db = None

# ---------------------------------------------------------------------------
# In-memory caches
# ---------------------------------------------------------------------------

_menu_df: pd.DataFrame = pd.DataFrame()
_orders_df: pd.DataFrame = pd.DataFrame()
_enriched_menu: pd.DataFrame = pd.DataFrame()
_combo_recommendations: list[dict] = []
_price_recommendations: list[dict] = []
_upsell_queue: list[dict] = []

# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------

app = FastAPI(
    title="Petpooja AI Copilot — Analytics Engine",
    description="Revenue Intelligence: menu classification, combo mining, price optimization",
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
    """Connect to MongoDB and load initial data."""
    global mongo_client, db, _menu_df, _orders_df, _enriched_menu
    global _combo_recommendations, _price_recommendations, _upsell_queue

    mongo_client = MongoClient(MONGO_URI)
    db = mongo_client[DB_NAME]
    print(f"\n🚀 Analytics Engine starting...")
    print(f"   📦 MongoDB: {MONGO_URI}")

    # Try to load data from CSV files (fallback for initial setup)
    data_dir = ROOT / "data"
    menu_csv = data_dir / "menu.csv"
    sales_csv = data_dir / "sales.csv"

    if menu_csv.exists() and sales_csv.exists():
        _menu_df = load_menu(str(menu_csv))
        _orders_df = load_orders(str(sales_csv))
        _enriched_menu = build_enriched_menu(_menu_df, _orders_df)
        _enriched_menu = classify_menu_items(_enriched_menu)

        print(f"   ✅ {len(_menu_df)} menu items loaded from CSV")
        print(f"   ✅ {_orders_df['order_id'].nunique()} historical orders loaded")

        # Run initial analytics
        rules_df = mine_combos(_orders_df)
        _combo_recommendations = recommend_combos(rules_df, _enriched_menu)
        _upsell_queue = build_upsell_queue(_enriched_menu, rules_df)
        _price_recommendations = generate_price_recommendations(_enriched_menu)

        print(f"   ✅ {len(rules_df)} association rules found")
        print(f"   ✅ {len(_combo_recommendations)} combo recommendations")
        print(f"   ✅ {len(_upsell_queue)} upsell queue items")
    else:
        print(f"   ⚠️  CSV files not found at {data_dir}, waiting for /run-analytics call")

    print(f"\n✨ Analytics Engine ready on port 8001")


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.post("/run-analytics")
async def run_analytics() -> dict:
    """
    Run the full analytics pipeline:
    1. Read menu + sales data
    2. Classify items, mine combos, generate price suggestions
    3. Write results to MongoDB (analytics_results + combo_rules)
    """
    global _enriched_menu, _combo_recommendations, _price_recommendations, _upsell_queue

    data_dir = ROOT / "data"
    menu_csv = data_dir / "menu.csv"
    sales_csv = data_dir / "sales.csv"

    if not menu_csv.exists() or not sales_csv.exists():
        raise HTTPException(status_code=400, detail="CSV data files not found in data/ directory")

    # 1. Load and enrich
    menu_df = load_menu(str(menu_csv))
    orders_df = load_orders(str(sales_csv))
    _enriched_menu = build_enriched_menu(menu_df, orders_df)
    _enriched_menu = classify_menu_items(_enriched_menu)

    # 2. Mine combos
    rules_df = mine_combos(orders_df)
    _combo_recommendations = recommend_combos(rules_df, _enriched_menu)
    _upsell_queue = build_upsell_queue(_enriched_menu, rules_df)
    _price_recommendations = generate_price_recommendations(_enriched_menu)

    # 3. Write combo_rules to MongoDB (overwrite)
    combo_collection = db["combo_rules"]
    combo_collection.delete_many({})  # Clear old data

    combo_docs = []
    for combo in _combo_recommendations:
        items = combo.get("items", [])
        combo_docs.append({
            "antecedent": items[0] if len(items) > 0 else "",
            "consequent": items[1] if len(items) > 1 else "",
            "confidence": combo.get("confidence", 0),
            "lift": combo.get("lift", 0),
            "support": combo.get("support", 0),
            "combo_price": combo.get("suggested_combo_price", 0),
            "normal_price": combo.get("individual_total", 0),
            "saving": combo.get("individual_total", 0) - combo.get("suggested_combo_price", 0),
            "strength": combo.get("strength", "Medium"),
        })

    if combo_docs:
        combo_collection.insert_many(combo_docs)

    # 4. Write upsell queue to MongoDB
    upsell_collection = db["upsell_suggestions"]
    upsell_collection.delete_many({})
    if _upsell_queue:
        upsell_collection.insert_many([{**u} for u in _upsell_queue])

    return {
        "success": True,
        "message": "Analytics pipeline completed",
        "results": {
            "items_classified": len(_enriched_menu),
            "combo_rules_generated": len(combo_docs),
            "upsell_queue_size": len(_upsell_queue),
            "price_recommendations": len(_price_recommendations),
        }
    }


@app.get("/menu-classification")
def menu_classification() -> dict:
    """Return enriched menu with quadrant labels and margins."""
    if _enriched_menu.empty:
        raise HTTPException(status_code=404, detail="No analytics data. Run /run-analytics first.")

    df = _enriched_menu.copy()
    for col in ["spice_levels_available", "available_sizes"]:
        if col in df.columns:
            df[col] = df[col].apply(lambda x: x if isinstance(x, list) else [x])

    return {
        "items": df.fillna("").to_dict(orient="records"),
        "total": len(df),
        "quadrant_summary": df["quadrant"].value_counts().to_dict() if "quadrant" in df.columns else {},
    }


@app.get("/combos")
def get_combos() -> dict:
    """Return top combo recommendations."""
    return {"combos": _combo_recommendations, "total": len(_combo_recommendations)}


@app.get("/upsell-queue")
def get_upsell_queue() -> dict:
    """Return the ranked upsell priority queue."""
    return {"upsell_queue": _upsell_queue, "total": len(_upsell_queue)}


@app.get("/price-recommendations")
def get_price_recommendations() -> dict:
    """Return strategic pricing recommendations."""
    return {"recommendations": _price_recommendations, "total": len(_price_recommendations)}


@app.get("/analytics/summary")
def analytics_summary() -> dict:
    """Return basic analytics summary."""
    if _enriched_menu.empty:
        return {"message": "No analytics data yet. Run /run-analytics first."}

    return {
        "total_menu_items": len(_enriched_menu),
        "total_combos": len(_combo_recommendations),
        "total_upsell_items": len(_upsell_queue),
        "total_price_recommendations": len(_price_recommendations),
        "quadrant_summary": _enriched_menu["quadrant"].value_counts().to_dict() if "quadrant" in _enriched_menu.columns else {},
    }


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "analytics-engine", "port": 8001}


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8001,
        reload=True,
    )
