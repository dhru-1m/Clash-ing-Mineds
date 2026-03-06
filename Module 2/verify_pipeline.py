import sys
sys.path.insert(0, '.')
import pandas as pd
from src.pipeline.ingest import load_menu, load_orders, build_enriched_menu, validate_data_quality
from src.engine.revenue_engine import classify_menu_items, build_upsell_queue

menu = load_menu('data/menu.csv')
orders = load_orders('data/sales.csv')
enriched = build_enriched_menu(menu, orders)
classified = classify_menu_items(enriched)

print(f'Menu items: {len(menu)}')
print(f'Orders: {orders.order_id.nunique()} unique orders, {len(orders)} line items')
print(f'Quadrant counts: {dict(classified.quadrant.value_counts())}')
vb = classified[classified.item_name == 'Veg Biryani'].iloc[0]
print(f'Veg Biryani: margin={vb.contribution_margin_pct:.1f}%, quadrant={vb.quadrant}')

report = validate_data_quality(classified, orders)
print(f'Low margin outliers: {report["low_margin_outliers"]}')
print(f'Items in sales not in menu: {report["items_in_sales_not_in_menu"]}')
print(f'Total orders: {report["total_orders"]}')

top_seller = classified.sort_values('total_units_sold', ascending=False).iloc[0]['item_name']
print(f'Top seller: {top_seller}')

queue = build_upsell_queue(classified, pd.DataFrame())
print(f'Upsell queue: {len(queue)} items')
print(f'Top 3 upsell: {[q["item_name"] for q in queue[:3]]}')

print('PIPELINE VERIFICATION OK')
