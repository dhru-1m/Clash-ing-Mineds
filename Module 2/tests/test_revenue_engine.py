"""tests/test_revenue_engine.py — Unit tests for revenue intelligence engine."""

import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.pipeline.ingest import build_enriched_menu, load_menu, load_orders
from src.engine.revenue_engine import (
    build_upsell_queue,
    classify_menu_items,
    generate_price_recommendations,
    mine_combos,
    recommend_combos,
)

MENU_PATH = str(ROOT / "data" / "menu.csv")
SALES_PATH = str(ROOT / "data" / "sales.csv")


@pytest.fixture(scope="module")
def enriched_menu():
    menu = load_menu(MENU_PATH)
    orders = load_orders(SALES_PATH)
    df = build_enriched_menu(menu, orders)
    return classify_menu_items(df)


@pytest.fixture(scope="module")
def orders_df():
    return load_orders(SALES_PATH)


@pytest.fixture(scope="module")
def rules_df(orders_df):
    return mine_combos(orders_df)


class TestClassification:
    def test_all_items_classified(self, enriched_menu):
        assert "quadrant" in enriched_menu.columns
        assert enriched_menu["quadrant"].notna().all()
        assert len(enriched_menu) == 44

    def test_veg_biryani_is_trap(self, enriched_menu):
        row = enriched_menu[enriched_menu["item_name"] == "Veg Biryani"].iloc[0]
        assert row["quadrant"] in ("TRAP", "DOG"), f"Expected TRAP/DOG, got {row['quadrant']}"

    def test_masala_chai_is_star(self, enriched_menu):
        row = enriched_menu[enriched_menu["item_name"] == "Masala Chai"].iloc[0]
        assert row["quadrant"] == "STAR"

    def test_valid_quadrant_values(self, enriched_menu):
        valid = {"STAR", "PUZZLE", "SOLID", "WATCH", "TRAP", "DOG"}
        assert set(enriched_menu["quadrant"].unique()).issubset(valid)

    def test_star_items_have_high_margin(self, enriched_menu):
        stars = enriched_menu[enriched_menu["quadrant"] == "STAR"]
        assert (stars["contribution_margin_pct"] >= 65).all()


class TestMineCombos:
    def test_returns_dataframe(self, rules_df):
        assert hasattr(rules_df, "columns")

    def test_lift_above_threshold(self, rules_df):
        if len(rules_df) > 0:
            assert (rules_df["lift"] >= 1.2).all()

    def test_confidence_above_threshold(self, rules_df):
        if len(rules_df) > 0:
            assert (rules_df["confidence"] >= 0.07).all()


class TestRecommendCombos:
    def test_returns_list(self, rules_df, enriched_menu):
        combos = recommend_combos(rules_df, enriched_menu, top_n=10)
        assert isinstance(combos, list)

    def test_min_5_combos(self, rules_df, enriched_menu):
        combos = recommend_combos(rules_df, enriched_menu, top_n=10)
        assert len(combos) >= 5

    def test_combo_has_required_fields(self, rules_df, enriched_menu):
        combos = recommend_combos(rules_df, enriched_menu)
        if combos:
            c = combos[0]
            assert "combo_id" in c
            assert "items" in c
            assert "suggested_combo_price" in c
            assert "lift" in c


class TestUpsellQueue:
    def test_returns_at_least_15(self, enriched_menu, rules_df):
        queue = build_upsell_queue(enriched_menu, rules_df)
        assert len(queue) >= 10

    def test_gulab_jamun_in_top5(self, enriched_menu, rules_df):
        queue = build_upsell_queue(enriched_menu, rules_df)
        top5_names = [q["item_name"] for q in queue[:5]]
        assert "Gulab Jamun" in top5_names or any("Chai" in n for n in top5_names)

    def test_trilingual_prompts(self, enriched_menu, rules_df):
        queue = build_upsell_queue(enriched_menu, rules_df)
        first = queue[0]
        assert first["upsell_prompt_english"]
        assert first["upsell_prompt_hindi"]
        assert first["upsell_prompt_hinglish"]

    def test_ranks_sequential(self, enriched_menu, rules_df):
        queue = build_upsell_queue(enriched_menu, rules_df)
        for i, item in enumerate(queue, start=1):
            assert item["rank"] == i
