"""Quick test: verify quantity parsing and no OpenAI dependency"""
import sys
sys.path.insert(0, '.')
import pandas as pd
from src.voice.copilot import _rule_based_intent, _extract_quantity

# Build a mini menu for testing
menu = pd.DataFrame([
    {"sku_id": "SKU001", "item_name": "Mango Lassi",        "category": "Beverage", "price": 90},
    {"sku_id": "SKU002", "item_name": "Sweet Lassi",         "category": "Beverage", "price": 70},
    {"sku_id": "SKU003", "item_name": "Paneer Butter Masala","category": "Main",     "price": 300},
    {"sku_id": "SKU004", "item_name": "Garlic Naan",         "category": "Bread",    "price": 60},
    {"sku_id": "SKU005", "item_name": "Masala Chai",         "category": "Beverage", "price": 30},
])

print("=" * 52)
print("  Quantity Parsing Tests")
print("=" * 52)

cases = [
    ("4 mango lassi",                       "Mango Lassi", 4),
    ("four mango lassi",                    "Mango Lassi", 4),
    ("char mango lassi",                    "Mango Lassi", 4),
    ("mango lassi 3",                       "Mango Lassi", 3),
    ("2 garlic naan aur 1 masala chai",     "Garlic Naan", 2),
    ("ek paneer butter masala full",        "Paneer Butter Masala", 1),
    ("do sweet lassi please",               "Sweet Lassi", 2),
    ("I want two masala chai",              "Masala Chai", 2),
    ("teen garlic naan chahiye",            "Garlic Naan", 3),
]

all_pass = True
for transcript, expected_item, expected_qty in cases:
    result = _rule_based_intent(transcript, menu, "auto")
    items = result.get("items", [])
    match = next((i for i in items if i["name"] == expected_item), None)
    actual_qty = match["quantity"] if match else 0
    status = "PASS" if actual_qty == expected_qty else "FAIL"
    if status == "FAIL":
        all_pass = False
    print(f"  [{status}] '{transcript}' → {expected_item} x{actual_qty} (expected x{expected_qty})")

print()
print("=" * 52)
print("  Multi-item order test")
print("=" * 52)
r = _rule_based_intent("2 garlic naan aur 1 paneer butter masala full aur 4 mango lassi", menu, "hinglish")
for it in r["items"]:
    print(f"  {it['quantity']}x {it['name']}  size={it['size']}")

print()
print("QUANTITY FIX:", "ALL PASSED" if all_pass else "SOME FAILED")
print()
print("OpenAI dependency check:")
import src.voice.copilot as c
has_openai_ref = hasattr(c, 'OPENAI_API_KEY')
print(f"  OPENAI_API_KEY constant removed: {'YES' if not has_openai_ref else 'NO'}")
print("Done.")
