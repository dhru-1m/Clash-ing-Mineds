"""tests/test_pipeline.py — Unit tests for data ingestion pipeline."""

import sys
from pathlib import Path

import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.pipeline.ingest import (
    build_enriched_menu,
    calculate_margins,
    calculate_sales_velocity,
    load_menu,
    load_orders,
    validate_data_quality,
)

MENU_PATH = str(ROOT / "data" / "menu.csv")
SALES_PATH = str(ROOT / "data" / "sales.csv")


@pytest.fixture(scope="module")
def menu_df():
    return load_menu(MENU_PATH)


@pytest.fixture(scope="module")
def orders_df():
    return load_orders(SALES_PATH)


@pytest.fixture(scope="module")
def enriched_df(menu_df, orders_df):
    return build_enriched_menu(menu_df, orders_df)


class TestLoadMenu:
    def test_row_count(self, menu_df):
        assert len(menu_df) == 44

    def test_sku_ids_generated(self, menu_df):
        assert "sku_id" in menu_df.columns
        assert menu_df["sku_id"].iloc[0] == "SKU001"
        assert menu_df["sku_id"].iloc[43] == "SKU044"

    def test_all_vegetarian(self, menu_df):
        assert menu_df["is_vegetarian"].all()

    def test_all_active(self, menu_df):
        assert menu_df["is_active"].all()

    def test_prices_positive(self, menu_df):
        assert (menu_df["price"] > 0).all()
        assert (menu_df["cost"] > 0).all()

    def test_spice_levels(self, menu_df):
        starter_row = menu_df[menu_df["category"] == "Starter"].iloc[0]
        assert "hot" in starter_row["spice_levels_available"]
        bread_row = menu_df[menu_df["category"] == "Bread"].iloc[0]
        assert bread_row["spice_levels_available"] == ["regular"]

    def test_available_sizes(self, menu_df):
        main_row = menu_df[menu_df["category"] == "Main"].iloc[0]
        assert "half" in main_row["available_sizes"]
        dessert_row = menu_df[menu_df["category"] == "Dessert"].iloc[0]
        assert dessert_row["available_sizes"] == ["regular"]

    def test_veg_biryani_price(self, menu_df):
        row = menu_df[menu_df["item_name"] == "Veg Biryani"].iloc[0]
        assert row["price"] == 260.0
        assert row["cost"] == 120.0


class TestLoadOrders:
    def test_order_type_derived(self, orders_df):
        assert "order_type" in orders_df.columns
        valid = {"dine_in", "takeaway", "phone_order"}
        assert set(orders_df["order_type"].unique()).issubset(valid)

    def test_is_peak_hour(self, orders_df):
        peak_rows = orders_df[orders_df["hour"].isin([12, 13, 17, 18, 19, 20])]
        assert peak_rows["is_peak_hour"].all()

    def test_was_upsold_false(self, orders_df):
        assert not orders_df["was_upsold"].any()

    def test_date_parsed(self, orders_df):
        assert pd.api.types.is_datetime64_any_dtype(orders_df["date"])

    def test_unique_orders(self, orders_df):
        assert orders_df["order_id"].nunique() >= 2900


class TestCalculateMargins:
    def test_margins_computed(self, menu_df):
        df = calculate_margins(menu_df)
        assert "contribution_margin_pct" in df.columns
        assert "margin_tier" in df.columns

    def test_veg_biryani_margin(self, menu_df):
        df = calculate_margins(menu_df)
        vb = df[df["item_name"] == "Veg Biryani"].iloc[0]
        expected = (260 - 120) / 260 * 100
        assert abs(vb["contribution_margin_pct"] - expected) < 0.1

    def test_no_negative_margins(self, menu_df):
        df = calculate_margins(menu_df)
        assert (df["contribution_margin_inr"] >= 0).all()


class TestDataQuality:
    def test_no_negative_margin_items(self, enriched_df, orders_df):
        report = validate_data_quality(enriched_df, orders_df)
        assert report["negative_margin_items"] == []

    def test_no_zero_cost(self, enriched_df, orders_df):
        report = validate_data_quality(enriched_df, orders_df)
        assert report["zero_cost_items"] == []

    def test_veg_biryani_low_margin(self, enriched_df, orders_df):
        report = validate_data_quality(enriched_df, orders_df)
        assert "Veg Biryani" in report["low_margin_outliers"]

    def test_no_orphan_sales_items(self, enriched_df, orders_df):
        report = validate_data_quality(enriched_df, orders_df)
        assert report["items_in_sales_not_in_menu"] == []
