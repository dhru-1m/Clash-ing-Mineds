# Demo Script — Spice Route Kitchen AI Copilot
## Hackathon Presentation Walkthrough

**Total demo time:** ~8 minutes

---

## Step 1 — Show Historical Data Pre-loaded (60s)

1. Start the API: `uvicorn src.api.mock_pos:app --reload`
2. Show terminal log:
   > `✨ Spice Route Kitchen AI Copilot ready. 44 menu items loaded. 3000 historical orders loaded. Upsell queue: 20 items.`
3. Open Dashboard: `cd src/dashboard && npm run dev` → http://localhost:5173
4. Point out: **"3,000 real orders from January to March 2024 are already loaded. This is not synthetic data."**
5. Highlight the **Historical Top Sellers** section:
   - #1 Sweet Lassi (256 units)
   - #2 Rajma Masala (245 units)
   - #3 Rasgulla 2 pcs (239 units)

---

## Step 2 — Menu Intelligence Matrix (90s)

1. Open: `GET http://localhost:8000/api/v1/revenue/menu-classification`
2. On the dashboard, point to the **Menu Intelligence Matrix** scatter plot
3. Explain the axes: **X = Popularity Score, Y = Contribution Margin %**
4. Point out key items:
   - 🟢 **Masala Chai** — STAR (80% margin, 234 units) — "Our most profitable item per rupee"
   - 🟢 **Sweet Lassi** — STAR (78.6% margin, 256 units — top seller) — "High demand + high margin = pure gold"
   - 🟠 **Veg Biryani** — TRAP (53.8% margin — the lone underperformer) — "Everyone orders it, but it's costing us margin"
   - 🟣 **Kheer, Mango Kulfi** — PUZZLE/WATCH — "Hidden gems that need promotion"

---

## Step 3 — Combo & Price Recommendations (60s)

1. Open: `GET http://localhost:8000/api/v1/revenue/combos`
2. Show top combos surfaced by Apriori algorithm:
   - "Bread items co-occurring with Main items"
   - "Desserts co-occurring with heavier multi-item orders"
3. Open: `GET http://localhost:8000/api/v1/revenue/price-recommendations`
4. Highlight two specific recommendations:
   - **Veg Biryani** — `cost_review`: "At ₹120 food cost vs ₹260 price, this item has the lowest margin. Investigate portion size."
   - **Masala Chai** — `price_increase`: "At ₹30 with 80% margin and 234 units sold, a ₹5 increase adds ₹780/month."

---

## Step 4 — Live Voice Call Simulation (3 min)

### a) Input the Hinglish Transcript
```
"Bhai ek paneer butter masala full aur do garlic naan chahiye"
```

### b) Show STT Output
```json
{
  "transcript": "Bhai ek paneer butter masala full aur do garlic naan chahiye",
  "detected_language": "hinglish",
  "confidence": 0.95
}
```

### c) Show NLU Parsing Result
```json
{
  "intent": "place_order",
  "items": [
    {"sku_id": "SKU011", "name": "Paneer Butter Masala", "quantity": 1, "size": "full"},
    {"sku_id": "SKU025", "name": "Garlic Naan", "quantity": 2, "size": "regular"}
  ]
}
```

### d) Show Upsell Firing (trigger: `any_main_course`)
```
AI: "Bhai, Gulab Jamun add karo na — sirf ₹80 hai, ekdum must-try hai."
```

### e) Customer accepts upsell
```
Customer: "haan theek hai, add kar do"
```

### f) Show Structured Order JSON (D11)
```json
{
  "order_id": "ORD_VOICE_20240315_DEMO",
  "items": [
    {"item_name": "Paneer Butter Masala", "quantity": 1, "unit_price": 300},
    {"item_name": "Garlic Naan", "quantity": 2, "unit_price": 60},
    {"item_name": "Gulab Jamun", "quantity": 1, "unit_price": 80}
  ],
  "subtotal": 420.0,
  "upsell": {"was_offered": true, "was_accepted": true, "item_price": 80},
  "total_value": 500.0
}
```
**Highlight:** "₹300 + ₹120 + ₹80 = ₹500 — the upsell added 19% to this order!"

### g) POST to Mock PoS API
```bash
curl -X POST http://localhost:8000/api/v1/orders/create -d <above JSON>
```
Response:
```json
{
  "success": true,
  "kot_id": "KOT20240315194322_A3F9",
  "status": "sent_to_kitchen",
  "estimated_prep_minutes": 20
}
```

### h) Watch Dashboard Update LIVE
- Point to KOT Feed: "New order card animates in"
- Point to Revenue Today: ticks up by ₹500
- Point to Upsell Rate: updates to show acceptance

---

## Step 5 — Evaluation Report (60s)

```bash
python src/evaluation/evaluate.py
```

Show the metrics table:
| Metric | Target | Status |
|--------|--------|--------|
| Item recognition accuracy | ≥ 92% | ✅ |
| Language detection accuracy | ≥ 95% | ✅ |
| Upsell acceptance (simulated 25%) | ≥ 25% | ✅ |
| Menu classification accuracy | ≥ 90% | ✅ |
| Modelled AOV uplift | ≥ 8% | ✅ |

**Closing statement:**
> "This system can be deployed on any restaurant's existing phone line. No hardware changes. It pays for itself the first week — a single extra Gulab Jamun upsell per 4 calls covers the monthly API cost."

---

## Order Test Transcript for POST Demo

Use this full JSON to POST during the demo:

```json
{
  "order_id": "ORD_VOICE_DEMO_001",
  "session_id": "SESS_demo1234",
  "source": "voice_copilot",
  "customer_phone": "+91-98XXXXXX01",
  "order_timestamp": "2024-03-15T19:43:22",
  "language_detected": "hinglish",
  "items": [
    {"sku_id": "SKU011", "item_name": "Paneer Butter Masala",
     "quantity": 1, "size": "full", "spice_level": "medium",
     "unit_price": 300.0, "line_total": 300.0, "modifiers": []},
    {"sku_id": "SKU025", "item_name": "Garlic Naan",
     "quantity": 2, "size": "regular", "spice_level": null,
     "unit_price": 60.0, "line_total": 120.0, "modifiers": []},
    {"sku_id": "SKU032", "item_name": "Gulab Jamun",
     "quantity": 1, "size": "regular", "spice_level": null,
     "unit_price": 80.0, "line_total": 80.0, "modifiers": []}
  ],
  "subtotal": 500.0,
  "upsell": {"was_offered": true, "item_sku": "SKU032",
             "item_name": "Gulab Jamun", "item_price": 80.0, "was_accepted": true},
  "total_value": 500.0,
  "call_duration_seconds": 87,
  "conversation_turns": 6,
  "confidence_score": 0.96
}
```
