# Petpooja Track — AI-Powered Revenue & Voice Copilot

## Project Overview

**Spice Route Kitchen AI Copilot** is a complete end-to-end AI-powered restaurant management system for a pure vegetarian North Indian restaurant in Surat, Gujarat. The system combines a **Revenue Intelligence Engine** that analyses real Point-of-Sale data to classify menu items, mine profitable combos, and build an upsell priority queue — with an **AI Voice Ordering Copilot** that accepts customer orders in English, Hindi, or Hinglish, applies real-time upsell suggestions, and pushes structured orders to a Mock PoS REST API.

All analytics are powered by 3,000 real orders (Jan–Mar 2024) from `data/sales.csv` and 44 real menu items from `data/menu.csv`. Nothing is synthetically generated except `voice_test_cases.json`.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Spice Route Kitchen                          │
│                  AI Copilot Architecture                        │
└─────────────────────────────────────────────────────────────────┘

  data/menu.csv  ──┐
  data/sales.csv ──┼──► [ingest.py]        ──► Enriched Menu + Orders
                   │         │
                   │    [revenue_engine.py] ──► Quadrant Classes
                   │         │                  Combo Rules (Apriori)
                   │         │                  Upsell Queue (ranked)
                   │         │                  Price Recommendations
                   │         ▼
  Phone/Audio ─────┼──► [copilot.py]        ──► STT (Whisper)
                   │    ▲    │                   Language Detection
                   │    │    │                   NLU (GPT-4o / fallback)
                   │    │    │                   Upsell Injection
                   │    │    ▼
                   │    └── D11 Structured Order JSON
                   │              │
                   │              ▼
                   └──────► [mock_pos.py / FastAPI]
                                  │
                         REST API + WebSocket
                                  │
                         [React Dashboard] ◄── WS Events + Polling
```

---

## Quick Start

### 1. Clone & Setup
```bash
git clone <repo-url>
cd petpooja-ai-copilot
```

### 2. Python Backend
```bash
# Create virtual environment
python -m venv venv
venv\Scripts\activate  # Windows

# Install dependencies
pip install -r requirements.txt

# Set up environment variables
copy .env.example .env
# Edit .env and add your OPENAI_API_KEY
```

### 3. Start the API Server
```bash
uvicorn src.api.mock_pos:app --reload
```
The server will log:
> `✨ Spice Route Kitchen AI Copilot ready. 44 menu items loaded. 3000 historical orders loaded. Upsell queue: 20 items.`

Swagger docs: **http://localhost:8000/docs**

### 4. Start the Dashboard
```bash
cd src/dashboard
npm install
npm run dev
```
Open: **http://localhost:5173**

---

## Dataset Notes

| File | Description | Do NOT regenerate |
|------|-------------|-------------------|
| `data/menu.csv` | 44 real menu items (name, category, price, cost) | ✅ Use as-is |
| `data/sales.csv` | ~6,600 line items, 3,000 orders, Jan–Mar 2024 | ✅ Use as-is |
| `data/voice_test_cases.json` | 20 NLU test transcripts | Generated once |

---

## Generating `voice_test_cases.json`
The file is already included in the repo. To regenerate:
```bash
# The file is already at data/voice_test_cases.json — no script needed.
# It contains 20 test cases with real SKU IDs and menu item names.
```

---

## Running the Evaluation Suite
```bash
python src/evaluation/evaluate.py
```
This runs:
1. Menu classification accuracy vs. ground truth (15 items)
2. Voice NLU accuracy on all 20 test transcripts
3. Upsell revenue simulation over historical phone orders

---

## Simulating a Voice Order

### Using the REST API directly:
```bash
curl -X POST http://localhost:8000/api/v1/orders/create \
  -H "Content-Type: application/json" \
  -d '{
    "order_id": "ORD_DEMO_001",
    "session_id": "SESS_demo1234",
    "source": "voice_copilot",
    "order_timestamp": "2024-03-15T19:43:22",
    "language_detected": "hinglish",
    "items": [
      {"sku_id": "SKU011", "item_name": "Paneer Butter Masala",
       "quantity": 1, "size": "full", "unit_price": 300.0, "line_total": 300.0, "modifiers": []},
      {"sku_id": "SKU025", "item_name": "Garlic Naan",
       "quantity": 2, "size": "regular", "unit_price": 60.0, "line_total": 120.0, "modifiers": []}
    ],
    "subtotal": 420.0,
    "upsell": {"was_offered": true, "item_sku": "SKU032", "item_name": "Gulab Jamun",
               "item_price": 80.0, "was_accepted": false},
    "total_value": 420.0,
    "call_duration_seconds": 87,
    "conversation_turns": 6,
    "confidence_score": 0.96
  }'
```

### Using Python copilot directly:
```python
from src.pipeline.ingest import load_menu, load_orders, build_enriched_menu
from src.engine.revenue_engine import classify_menu_items, mine_combos, build_upsell_queue
from src.voice.copilot import run_voice_session

menu = load_menu("data/menu.csv")
orders = load_orders("data/sales.csv")
enriched = classify_menu_items(build_enriched_menu(menu, orders))
queue = build_upsell_queue(enriched, mine_combos(orders))

result = run_voice_session(
    ["bhai ek paneer butter masala full aur do garlic naan chahiye"],
    enriched,
    queue,
    mock=True
)
print(result)
```

---

## API Endpoint Reference

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/v1/orders/create` | Create order + KOT |
| `GET` | `/api/v1/orders` | List all KOTs |
| `GET` | `/api/v1/orders/{kot_id}` | Get single KOT |
| `PATCH` | `/api/v1/orders/{kot_id}/status` | Update KOT status |
| `GET` | `/api/v1/menu` | Full enriched menu |
| `GET` | `/api/v1/analytics/summary` | Live + historical analytics |
| `GET` | `/api/v1/revenue/menu-classification` | Items with quadrant labels |
| `GET` | `/api/v1/revenue/combos` | Combo recommendations |
| `GET` | `/api/v1/revenue/upsell-queue` | Ranked upsell queue |
| `GET` | `/api/v1/revenue/price-recommendations` | Price strategy recommendations |
| `WS` | `/ws/orders` | Real-time WebSocket feed |
| `GET` | `/docs` | Swagger API documentation |

---

## Running Tests
```bash
# All tests
pytest tests/ -v

# Specific module
pytest tests/test_pipeline.py -v
pytest tests/test_revenue_engine.py -v
```

---

## Known Limitations & Future Improvements

- **Real audio**: Requires a valid `OPENAI_API_KEY` for Whisper STT. Without it, the system falls back to text-based mock mode.
- **MongoDB persistence**: The current implementation uses in-memory stores. MongoDB integration is wired via `motor`/`pymongo` but can be connected via `MONGODB_URI` in `.env`.
- **Association mining**: Real-world support values are low (<0.5%) due to 61% of orders being 1–2 items. Thresholds are tuned accordingly (`min_support=0.003`).
- **Future**: Real-time kitchen display (KDS), table management, payment integration.
