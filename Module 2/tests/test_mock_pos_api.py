"""tests/test_mock_pos_api.py — Integration tests for the Mock PoS FastAPI."""

import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

try:
    from httpx import AsyncClient, ASGITransport
    from src.api.mock_pos import app
    HTTPX_AVAILABLE = True
except ImportError:
    HTTPX_AVAILABLE = False


pytestmark = pytest.mark.skipif(not HTTPX_AVAILABLE, reason="httpx not installed")

SAMPLE_ORDER = {
    "order_id": "ORD_TEST_001",
    "session_id": "SESS_abcd1234",
    "source": "voice_copilot",
    "customer_phone": "+91-98XXXXXX01",
    "order_timestamp": "2024-03-15T19:43:22",
    "language_detected": "hinglish",
    "items": [
        {
            "sku_id": "SKU011",
            "item_name": "Paneer Butter Masala",
            "quantity": 1,
            "size": "full",
            "spice_level": "medium",
            "unit_price": 300.0,
            "line_total": 300.0,
            "modifiers": [],
        },
        {
            "sku_id": "SKU025",
            "item_name": "Garlic Naan",
            "quantity": 2,
            "size": "regular",
            "spice_level": None,
            "unit_price": 60.0,
            "line_total": 120.0,
            "modifiers": [],
        },
    ],
    "subtotal": 420.0,
    "upsell": {
        "was_offered": True,
        "item_sku": "SKU032",
        "item_name": "Gulab Jamun",
        "item_price": 80.0,
        "was_accepted": False,
    },
    "total_value": 420.0,
    "call_duration_seconds": 87,
    "conversation_turns": 6,
    "confidence_score": 0.96,
}


@pytest.fixture(scope="module")
def anyio_backend():
    return "asyncio"


@pytest.mark.anyio
async def test_menu_endpoint():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/v1/menu")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_items"] == 44


@pytest.mark.anyio
async def test_analytics_endpoint():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/v1/analytics/summary")
    assert resp.status_code == 200
    assert "baseline_aov_historical" in resp.json()


@pytest.mark.anyio
async def test_create_order():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post("/api/v1/orders/create", json=SAMPLE_ORDER)
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert "kot_id" in data
    assert data["status"] == "sent_to_kitchen"


@pytest.mark.anyio
async def test_invalid_sku():
    bad_order = dict(SAMPLE_ORDER)
    bad_order["items"] = [
        {**SAMPLE_ORDER["items"][0], "sku_id": "SKU999"}
    ]
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post("/api/v1/orders/create", json=bad_order)
    assert resp.status_code == 400


@pytest.mark.anyio
async def test_upsell_queue_endpoint():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/v1/revenue/upsell-queue")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["upsell_queue"]) >= 10


@pytest.mark.anyio
async def test_menu_classification_endpoint():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/v1/revenue/menu-classification")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 44
    items = data["items"]
    veg_biryani = next((i for i in items if i["item_name"] == "Veg Biryani"), None)
    assert veg_biryani is not None
    assert veg_biryani["quadrant"] in ("TRAP", "DOG")
