"""Final verification script — run after verify_pipeline.py"""
import sys
sys.path.insert(0, '.')
import pandas as pd
from src.pipeline.ingest import load_menu, load_orders, build_enriched_menu
from src.engine.revenue_engine import (
    classify_menu_items, recommend_combos, build_upsell_queue,
    generate_price_recommendations
)

menu = load_menu('data/menu.csv')
orders = load_orders('data/sales.csv')
enriched = build_enriched_menu(menu, orders)
classified = classify_menu_items(enriched)
queue = build_upsell_queue(classified, pd.DataFrame())
price_recs = generate_price_recommendations(classified)

print('=== FINAL VERIFICATION RESULTS ===')
print(f'Menu items loaded: {len(menu)} (expected: 44) -- {"OK" if len(menu)==44 else "FAIL"}')
print(f'Orders loaded: {orders.order_id.nunique()} unique (expected: ~3000)')
print(f'Line items: {len(orders)}')
print(f'Upsell queue: {len(queue)} items -- {"OK" if len(queue)>=15 else "FAIL"}')

vb = classified[classified.item_name=='Veg Biryani'].iloc[0]
print(f'Veg Biryani quadrant: {vb.quadrant} (expected: TRAP or DOG) -- {"OK" if vb.quadrant in ("TRAP","DOG") else "FAIL"}')

top3 = classified.sort_values('total_units_sold', ascending=False).head(3)
print('Top 3 sellers:')
for _, r in top3.iterrows():
    print(f'  {r["item_name"]}: {r["total_units_sold"]} units')

low_margin = classified[classified.contribution_margin_pct < 60]
print(f'Low-margin items (<60%): {list(low_margin["item_name"])}')

print('Top 5 upsell items:')
for item in queue[:5]:
    print(f'  #{item["rank"]} {item["item_name"]} (score={item["upsell_score"]})')

sweet_lassi_rank = next((i["rank"] for i in queue if i["item_name"] == "Sweet Lassi"), None)
masala_chai_rank = next((i["rank"] for i in queue if i["item_name"] == "Masala Chai"), None)
gulab_rank = next((i["rank"] for i in queue if i["item_name"] == "Gulab Jamun"), None)
print(f'Sweet Lassi rank: {sweet_lassi_rank}, Masala Chai rank: {masala_chai_rank}, Gulab Jamun rank: {gulab_rank}')

# Check combos from fallback
combos = recommend_combos(pd.DataFrame(), classified, top_n=10)
print(f'Combos (fallback): {len(combos)} -- {"OK" if len(combos)>=5 else "FAIL"}')

# Check price recs
trap_recs = [r for r in price_recs if r["quadrant"] == "TRAP"]
print(f'TRAP items with recs: {[r["item_name"] for r in trap_recs]}')

print()
print('ALL CHECKS COMPLETE')
