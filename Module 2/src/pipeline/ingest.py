"""
src/pipeline/ingest.py
Data Ingestion & Preprocessing Pipeline for Petpooja AI Copilot.
Loads menu.csv and sales.csv, enriches with generated columns, computes margins and velocity.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

SPICE_CATEGORIES = {"Starter", "Main", "Rice"}
SIZE_CATEGORIES = {"Main"}
PEAK_HOURS = {12, 13, 17, 18, 19, 20}


# ---------------------------------------------------------------------------
# Menu ingestion
# ---------------------------------------------------------------------------

def load_menu(filepath: str) -> pd.DataFrame:
    """Load and enrich menu.csv.

    Parameters
    ----------
    filepath: str
        Path to menu.csv (columns: name, category, price, cost).

    Returns
    -------
    pd.DataFrame
        Enriched DataFrame with generated columns: sku_id, item_name,
        is_vegetarian, spice_levels_available, available_sizes, is_active.
    """
    df = pd.read_csv(filepath)

    required = {"name", "category", "price", "cost"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"menu.csv is missing columns: {missing}")

    if df[list(required)].isnull().any().any():
        raise ValueError("menu.csv contains null values in required columns.")

    df["price"] = df["price"].astype(float)
    df["cost"] = df["cost"].astype(float)

    # Generated enrichment columns
    df["sku_id"] = [f"SKU{str(i).zfill(3)}" for i in range(1, len(df) + 1)]
    df["item_name"] = df["name"]
    df["is_vegetarian"] = True

    df["spice_levels_available"] = df["category"].apply(
        lambda c: ["mild", "medium", "hot"] if c in SPICE_CATEGORIES else ["regular"]
    )
    df["available_sizes"] = df["category"].apply(
        lambda c: ["half", "full"] if c in SIZE_CATEGORIES else ["regular"]
    )
    df["is_active"] = True

    return df.reset_index(drop=True)


# ---------------------------------------------------------------------------
# Orders ingestion
# ---------------------------------------------------------------------------

def load_orders(filepath: str) -> pd.DataFrame:
    """Load and enrich sales.csv.

    Parameters
    ----------
    filepath: str
        Path to sales.csv (long format, one row per line item).

    Returns
    -------
    pd.DataFrame
        Enriched DataFrame with derived columns: order_type, is_peak_hour,
        month, week_number, was_upsold, customer_phone.
    """
    df = pd.read_csv(filepath)

    required = {"order_id", "item_name", "quantity", "date", "hour", "day_of_week"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"sales.csv is missing columns: {missing}")

    df["date"] = pd.to_datetime(df["date"], dayfirst=True)
    df["quantity"] = df["quantity"].astype(int)
    df["hour"] = df["hour"].astype(int)
    df["order_id"] = df["order_id"].astype(int)

    # order_type — deterministic via order_id % 10
    def _order_type(oid: int) -> str:
        r = oid % 10
        if r in (0, 1, 2, 3):
            return "dine_in"
        elif r in (4, 5, 6):
            return "takeaway"
        else:
            return "phone_order"

    df["order_type"] = df["order_id"].apply(_order_type)
    df["is_peak_hour"] = df["hour"].isin(PEAK_HOURS)
    df["month"] = df["date"].dt.month
    df["week_number"] = df["date"].dt.isocalendar().week.astype(int)
    df["was_upsold"] = False

    # Masked phone for phone orders
    df["customer_phone"] = df.apply(
        lambda row: f"+91-98XXXXXX{str(row['order_id'])[-2:].zfill(2)}"
        if row["order_type"] == "phone_order"
        else None,
        axis=1,
    )

    return df.reset_index(drop=True)


# ---------------------------------------------------------------------------
# Margin computation
# ---------------------------------------------------------------------------

def calculate_margins(menu_df: pd.DataFrame) -> pd.DataFrame:
    """Add margin columns to menu DataFrame.

    Columns added:
    - contribution_margin_inr
    - contribution_margin_pct
    - margin_tier: 'high' | 'medium' | 'low'
    """
    df = menu_df.copy()
    df["contribution_margin_inr"] = df["price"] - df["cost"]
    df["contribution_margin_pct"] = (df["contribution_margin_inr"] / df["price"]) * 100

    def _tier(pct: float) -> str:
        if pct > 75:
            return "high"
        elif pct >= 60:
            return "medium"
        else:
            return "low"

    df["margin_tier"] = df["contribution_margin_pct"].apply(_tier)
    return df


# ---------------------------------------------------------------------------
# Sales velocity
# ---------------------------------------------------------------------------

def calculate_sales_velocity(menu_df: pd.DataFrame, orders_df: pd.DataFrame) -> pd.DataFrame:
    """Compute per-item sales velocity and merge with menu.

    Parameters
    ----------
    menu_df : pd.DataFrame
        Enriched menu (must have item_name, price).
    orders_df : pd.DataFrame
        Orders long-format (must have item_name, quantity).

    Returns
    -------
    pd.DataFrame
        menu_df augmented with: total_units_sold, total_revenue,
        avg_daily_units, popularity_score.
    """
    DAYS = 90  # Jan 1 – Mar 31 2024

    velocity = (
        orders_df.groupby("item_name")["quantity"]
        .sum()
        .reset_index()
        .rename(columns={"quantity": "total_units_sold"})
    )

    df = menu_df.merge(velocity, on="item_name", how="left")
    df["total_units_sold"] = df["total_units_sold"].fillna(0).astype(int)
    df["total_revenue"] = df["total_units_sold"] * df["price"]
    df["avg_daily_units"] = df["total_units_sold"] / DAYS

    # Percentile rank 0-100
    df["popularity_score"] = df["total_units_sold"].rank(pct=True) * 100

    return df


# ---------------------------------------------------------------------------
# Data quality validation
# ---------------------------------------------------------------------------

def validate_data_quality(menu_df: pd.DataFrame, orders_df: pd.DataFrame) -> dict[str, Any]:
    """Run data quality checks and return a quality report dict."""
    # Ensure margins computed
    if "contribution_margin_pct" not in menu_df.columns:
        menu_df = calculate_margins(menu_df)

    menu_items = set(menu_df["item_name"].unique())
    sales_items = set(orders_df["item_name"].unique())

    date_min = orders_df["date"].min().strftime("%d-%m-%Y")
    date_max = orders_df["date"].max().strftime("%d-%m-%Y")

    missing_fields: dict[str, int] = {}
    for col in menu_df.columns:
        n = menu_df[col].isnull().sum()
        if n:
            missing_fields[f"menu.{col}"] = int(n)
    for col in orders_df.columns:
        n = orders_df[col].isnull().sum()
        if n:
            missing_fields[f"sales.{col}"] = int(n)

    return {
        "negative_margin_items": menu_df[menu_df["contribution_margin_inr"] < 0]["item_name"].tolist(),
        "zero_cost_items": menu_df[menu_df["cost"] == 0]["item_name"].tolist(),
        "inactive_items": menu_df[~menu_df.get("is_active", pd.Series([True] * len(menu_df)))]["item_name"].tolist(),
        "low_margin_outliers": menu_df[menu_df["contribution_margin_pct"] < 60]["item_name"].tolist(),
        "items_in_menu_not_in_sales": list(menu_items - sales_items),
        "items_in_sales_not_in_menu": list(sales_items - menu_items),
        "missing_fields": missing_fields,
        "total_orders": int(orders_df["order_id"].nunique()),
        "total_line_items": len(orders_df),
        "date_range": {"from": date_min, "to": date_max},
    }


# ---------------------------------------------------------------------------
# Build enriched master menu
# ---------------------------------------------------------------------------

def build_enriched_menu(menu_df: pd.DataFrame, orders_df: pd.DataFrame) -> pd.DataFrame:
    """Merge margin + velocity into one master DataFrame.

    This is the primary input to the Revenue Intelligence Engine.
    """
    df = calculate_margins(menu_df)
    df = calculate_sales_velocity(df, orders_df)
    return df


# ---------------------------------------------------------------------------
# Quick test / CLI runner
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    base = Path(__file__).resolve().parents[2]
    menu = load_menu(str(base / "data" / "menu.csv"))
    orders = load_orders(str(base / "data" / "sales.csv"))
    enriched = build_enriched_menu(menu, orders)
    report = validate_data_quality(enriched, orders)

    print("=== Data Quality Report ===")
    for k, v in report.items():
        print(f"  {k}: {v}")

    print(f"\nEnriched menu shape: {enriched.shape}")
    print(enriched[["item_name", "category", "price", "contribution_margin_pct", "popularity_score", "total_units_sold"]].to_string())
