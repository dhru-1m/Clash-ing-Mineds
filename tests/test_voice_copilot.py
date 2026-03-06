"""tests/test_voice_copilot.py — Unit tests for voice ordering copilot."""

import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.pipeline.ingest import build_enriched_menu, load_menu, load_orders
from src.voice.copilot import (
    detect_language,
    fuzzy_match_item,
    parse_order_intent,
    run_voice_session,
    should_fire_upsell,
    transcribe_audio,
)
from src.engine.revenue_engine import (
    build_upsell_queue,
    classify_menu_items,
    mine_combos,
)

MENU_PATH = str(ROOT / "data" / "menu.csv")
SALES_PATH = str(ROOT / "data" / "sales.csv")


@pytest.fixture(scope="module")
def menu_df():
    m = load_menu(MENU_PATH)
    o = load_orders(SALES_PATH)
    enriched = build_enriched_menu(m, o)
    return classify_menu_items(enriched)


@pytest.fixture(scope="module")
def upsell_queue(menu_df):
    orders = load_orders(SALES_PATH)
    rules = mine_combos(orders)
    return build_upsell_queue(menu_df, rules)


class TestTranscribeAudio:
    def test_mock_passthrough(self):
        result = transcribe_audio("ek paneer tikka chahiye", mock=True)
        assert result["transcript"] == "ek paneer tikka chahiye"
        assert 0 < result["confidence"] <= 1.0

    def test_returns_language(self):
        result = transcribe_audio("hello I want garlic naan", mock=True)
        assert result["detected_language"] in ("english", "hindi", "hinglish", "other")


class TestDetectLanguage:
    def test_english(self):
        assert detect_language("I want one paneer tikka please") == "english"

    def test_hindi(self):
        assert detect_language("ek dal makhani chahiye") in ("hindi", "hinglish")

    def test_hinglish(self):
        result = detect_language("bhai ek sweet lassi do na please")
        assert result in ("hinglish", "hindi", "english")


class TestFuzzyMatch:
    def test_exact_match(self, menu_df):
        results = fuzzy_match_item("Paneer Tikka", menu_df, threshold=75)
        assert len(results) > 0
        assert results[0]["item_name"] == "Paneer Tikka"

    def test_fuzzy_match(self, menu_df):
        results = fuzzy_match_item("paner tikka", menu_df, threshold=60)
        assert len(results) > 0

    def test_no_match_below_threshold(self, menu_df):
        results = fuzzy_match_item("xyzabc123", menu_df, threshold=90)
        assert len(results) == 0


class TestShouldFireUpsell:
    def test_fires_with_main_course(self, upsell_queue):
        order = [{"name": "Paneer Butter Masala", "category": "Main",
                  "unit_price": 300, "quantity": 1}]
        session = {"upsell_fired": False}
        result = should_fire_upsell(order, upsell_queue, session)
        assert result is not None

    def test_no_second_upsell(self, upsell_queue):
        order = [{"name": "Dal Makhani", "category": "Main",
                  "unit_price": 180, "quantity": 1}]
        session = {"upsell_fired": True}
        result = should_fire_upsell(order, upsell_queue, session)
        assert result is None

    def test_no_upsell_above_500(self, upsell_queue):
        order = [
            {"name": "Shahi Paneer", "category": "Main", "unit_price": 280, "quantity": 2},
            {"name": "Garlic Naan", "category": "Bread", "unit_price": 60, "quantity": 4},
        ]
        session = {"upsell_fired": False}
        result = should_fire_upsell(order, upsell_queue, session)
        assert result is None  # 560 + 240 > 500


class TestVoiceSession:
    def test_single_turn_english(self, menu_df, upsell_queue):
        result = run_voice_session(
            ["one paneer tikka and two garlic naan please"],
            menu_df,
            upsell_queue,
            mock=True,
        )
        assert "session_id" in result
        assert "items" in result
        assert isinstance(result["items"], list)

    def test_hinglish_order(self, menu_df, upsell_queue):
        result = run_voice_session(
            ["bhai ek veg biryani aur ek sweet lassi do na"],
            menu_df,
            upsell_queue,
            mock=True,
        )
        assert "order_id" in result

    def test_structured_order_fields(self, menu_df, upsell_queue):
        result = run_voice_session(
            ["one masala chai please"],
            menu_df,
            upsell_queue,
            mock=True,
        )
        required = ["order_id", "session_id", "source", "items",
                    "subtotal", "total_value", "conversation_turns"]
        for field in required:
            assert field in result, f"Missing field: {field}"
