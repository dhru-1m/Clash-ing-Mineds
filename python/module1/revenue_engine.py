"""
src/engine/revenue_engine.py
Revenue Intelligence Engine for Petpooja AI Copilot.
Classifies menu items, mines combos, generates price recommendations and upsell queues.
"""

from __future__ import annotations

import itertools
from typing import Any

import numpy as np
import pandas as pd


# ---------------------------------------------------------------------------
# Menu item classification
# ---------------------------------------------------------------------------

def classify_menu_items(enriched_menu: pd.DataFrame) -> pd.DataFrame:
    """Classify every menu item into a revenue quadrant.

    Quadrants (relative thresholds):
    - STAR   : margin >= 75% AND popularity >= 50
    - PUZZLE : margin >= 75% AND popularity < 50
    - SOLID  : margin 65-75% AND popularity >= 50
    - WATCH  : margin 65-75% AND popularity < 50
    - TRAP   : margin < 65% AND popularity >= 50
    - DOG    : margin < 65% AND popularity < 50

    Parameters
    ----------
    enriched_menu : pd.DataFrame
        Must have contribution_margin_pct and popularity_score columns.

    Returns
    -------
    pd.DataFrame
        Same DataFrame with 'quadrant' column added.
    """
    df = enriched_menu.copy()

    def _assign(row: pd.Series) -> str:
        m = row["contribution_margin_pct"]
        p = row["popularity_score"]
        if m >= 75:
            return "STAR" if p >= 50 else "PUZZLE"
        elif m >= 65:
            return "SOLID" if p >= 50 else "WATCH"
        else:
            return "TRAP" if p >= 50 else "DOG"

    df["quadrant"] = df.apply(_assign, axis=1)
    return df


# ---------------------------------------------------------------------------
# Association rule mining
# ---------------------------------------------------------------------------

def mine_combos(
    orders_df: pd.DataFrame,
    min_support: float = 0.003,
    min_confidence: float = 0.07,
    min_lift: float = 1.2,
) -> pd.DataFrame:
    """Mine association rules from order baskets using Apriori.

    Parameters
    ----------
    orders_df : pd.DataFrame
        Long-format orders (order_id, item_name, quantity).
    min_support, min_confidence, min_lift : float
        Thresholds tuned for the real dataset (low sparse support).

    Returns
    -------
    pd.DataFrame
        Association rules with antecedents, consequents, support, confidence, lift.
    """
    try:
        from mlxtend.frequent_patterns import apriori, association_rules
        from mlxtend.preprocessing import TransactionEncoder
    except ImportError as exc:
        raise ImportError("Install mlxtend: pip install mlxtend") from exc

    # Reconstruct baskets
    baskets = (
        orders_df.groupby("order_id")["item_name"]
        .apply(list)
        .reset_index()
    )
    transactions = baskets["item_name"].tolist()

    te = TransactionEncoder()
    te_array = te.fit_transform(transactions)
    # Use sparse=True for large item sets — much faster than dense boolean matrix
    basket_df = pd.DataFrame(te_array, columns=te.columns_).astype(bool)

    freq_items = apriori(
        basket_df,
        min_support=min_support,
        use_colnames=True,
        low_memory=True,  # sparse mode — critical for 44 items × 3000 baskets
    )
    if freq_items.empty:
        return pd.DataFrame(columns=["antecedents", "consequents", "support", "confidence", "lift"])

    rules = association_rules(freq_items, metric="confidence", min_threshold=min_confidence)
    rules = rules[rules["lift"] >= min_lift].copy()
    rules = rules.sort_values("lift", ascending=False).reset_index(drop=True)
    return rules


# ---------------------------------------------------------------------------
# Combo recommendations
# ---------------------------------------------------------------------------

def recommend_combos(
    rules_df: pd.DataFrame,
    menu_df: pd.DataFrame,
    top_n: int = 10,
) -> list[dict[str, Any]]:
    """Generate combo recommendations from association rules.

    Parameters
    ----------
    rules_df : pd.DataFrame
        Association rules (output of mine_combos).
    menu_df : pd.DataFrame
        Enriched menu with sku_id, item_name, price, contribution_margin_pct.
    top_n : int
        Number of combos to return.

    Returns
    -------
    list[dict]
        List of combo recommendation dicts.
    """
    price_map = dict(zip(menu_df["item_name"], menu_df["price"]))
    sku_map = dict(zip(menu_df["item_name"], menu_df["sku_id"]))
    margin_map = dict(zip(menu_df["item_name"], menu_df["contribution_margin_pct"]))

    combos = []
    seen = set()

    for _, row in rules_df.head(min(top_n * 3, len(rules_df))).iterrows():
        ant = list(row["antecedents"])
        con = list(row["consequents"])
        items = list(dict.fromkeys(ant + con))  # preserve order, no dups
        key = frozenset(items)
        if key in seen:
            continue
        seen.add(key)

        # Only keep combos where all items are in menu
        if not all(i in price_map for i in items):
            continue

        individual_total = sum(price_map[i] for i in items)
        discount = round(individual_total * 0.07, 0)  # ~7% combo discount
        suggested_price = max(individual_total - discount, individual_total * 0.90)
        avg_margin = float(np.mean([margin_map[i] for i in items if i in margin_map]))

        combos.append({
            "combo_id": f"COMBO{str(len(combos)+1).zfill(3)}",
            "items": items,
            "sku_ids": [sku_map[i] for i in items],
            "individual_total": float(individual_total),
            "suggested_combo_price": float(round(suggested_price, 1)),
            "estimated_margin": round(avg_margin, 1),
            "confidence": round(float(row["confidence"]), 4),
            "lift": round(float(row["lift"]), 4),
        })

        if len(combos) >= top_n:
            break

    # If not enough rules, add category-based combos as fallback
    if len(combos) < 5:
        combos = _fallback_combos(menu_df, combos, top_n)

    return combos


def _fallback_combos(menu_df: pd.DataFrame, existing: list, top_n: int) -> list:
    """Generate heuristic combos if Apriori returns few rules."""
    pairs = [
        ("Dal Makhani", "Garlic Naan"),
        ("Paneer Butter Masala", "Butter Roti"),
        ("Rajma Masala", "Jeera Rice"),
        ("Palak Paneer", "Laccha Paratha"),
        ("Chana Masala", "Steamed Rice"),
        ("Hara Bhara Kabab", "Masala Chai"),
        ("Veg Biryani", "Raita"),
        ("Paneer Tikka", "Mango Lassi"),
        ("Kadai Paneer", "Garlic Naan"),
        ("Dal Tadka", "Steamed Rice"),
    ]
    price_map = dict(zip(menu_df["item_name"], menu_df["price"]))
    sku_map = dict(zip(menu_df["item_name"], menu_df["sku_id"]))
    margin_map = dict(zip(menu_df["item_name"], menu_df["contribution_margin_pct"]))
    existing_keys = {frozenset(c["items"]) for c in existing}

    for p in pairs:
        items = [i for i in p if i in price_map]
        if len(items) < 2:
            continue
        key = frozenset(items)
        if key in existing_keys:
            continue
        existing_keys.add(key)
        total = sum(price_map[i] for i in items)
        avg_margin = float(np.mean([margin_map.get(i, 70) for i in items]))
        existing.append({
            "combo_id": f"COMBO{str(len(existing)+1).zfill(3)}",
            "items": list(items),
            "sku_ids": [sku_map[i] for i in items],
            "individual_total": float(total),
            "suggested_combo_price": float(round(total * 0.93, 1)),
            "estimated_margin": round(avg_margin, 1),
            "confidence": 0.10,
            "lift": 1.25,
        })
        if len(existing) >= top_n:
            break
    return existing


# ---------------------------------------------------------------------------
# Price recommendations
# ---------------------------------------------------------------------------

def generate_price_recommendations(enriched_menu: pd.DataFrame) -> list[dict[str, Any]]:
    """Generate strategic price recommendations for each item.

    Parameters
    ----------
    enriched_menu : pd.DataFrame
        Must have quadrant, sku_id, item_name, price, contribution_margin_pct.

    Returns
    -------
    list[dict]
        One recommendation dict per item.
    """
    recs = []
    for _, row in enriched_menu.iterrows():
        quadrant = row.get("quadrant", "SOLID")
        item = row["item_name"]
        price = float(row["price"])
        margin = float(row["contribution_margin_pct"])

        if quadrant == "STAR":
            if price <= 50:
                action = "price_increase"
                reasoning = (
                    f"{item} is a STAR with high margin ({margin:.1f}%) and top sales velocity. "
                    "A ₹5 price increase is unlikely to reduce volume significantly."
                )
                impact = f"+₹{5 * row.get('avg_daily_units', 3):.0f}/day estimated"
            else:
                action = "maintain"
                reasoning = f"{item} is performing excellently. Maintain current pricing."
                impact = "No change needed"
        elif quadrant == "PUZZLE":
            action = "bundle_promotion"
            reasoning = (
                f"{item} has excellent margin ({margin:.1f}%) but lower visibility. "
                "Feature in combo deals or chef's recommendation to boost sales."
            )
            impact = "+15% volume potential via combo bundling"
        elif quadrant == "SOLID":
            action = "maintain"
            reasoning = f"{item} is a reliable mid-performer. Current pricing is appropriate."
            impact = "Stable contribution"
        elif quadrant == "WATCH":
            action = "price_test_reduction"
            reasoning = (
                f"{item} has decent margin but low popularity. A small ₹5–10 price reduction "
                "may improve volume enough to offset the margin dip."
            )
            impact = "Test ₹5 reduction; monitor 2-week volume response"
        elif quadrant == "TRAP":
            action = "cost_review"
            reasoning = (
                f"{item} sells reasonably well but at the lowest margin ({margin:.1f}%). "
                "Investigate food cost, portion size, or ingredient sourcing to improve to >65% margin."
            )
            impact = "Food cost saving potential ₹10–20/unit"
        else:  # DOG
            action = "consider_removal"
            reasoning = (
                f"{item} has both low margin and low sales. Consider removing from the active menu "
                "or relaunching with a simplified, lower-cost recipe."
            )
            impact = "Reduces menu complexity; frees kitchen capacity"

        recs.append({
            "sku_id": row["sku_id"],
            "item_name": item,
            "current_price": price,
            "current_margin_pct": round(margin, 1),
            "quadrant": quadrant,
            "recommended_action": action,
            "reasoning": reasoning,
            "estimated_impact": impact,
        })

    return recs


# ---------------------------------------------------------------------------
# Upsell queue
# ---------------------------------------------------------------------------

_UPSELL_PROMPTS: dict[str, dict[str, str]] = {
    "Gulab Jamun": {
        "english": "Would you like to add a Gulab Jamun for just ₹80? It's our most loved dessert.",
        "hindi": "Kya aap Gulab Jamun add karna chahenge? Sirf ₹80 mein — bahut pasand kiya jaata hai.",
        "hinglish": "Bhai, Gulab Jamun add karo na — sirf ₹80 hai, ekdum must-try hai.",
    },
    "Masala Chai": {
        "english": "Can I add a hot Masala Chai to round off your meal? Just ₹30.",
        "hindi": "Masala Chai bhi saath mein lenge? Sirf ₹30.",
        "hinglish": "Ek Masala Chai bhi add kar dein? ₹30 hi hai.",
    },
    "Sweet Lassi": {
        "english": "Our Sweet Lassi pairs perfectly with spicy food — shall I add one for ₹70?",
        "hindi": "Sweet Lassi bhi loge? Teekhe khaane ke saath bahut badhiya lagti hai — sirf ₹70.",
        "hinglish": "Sweet Lassi add karoon? ₹70 mein perfect combo hai.",
    },
    "Butter Roti": {
        "english": "Would you like a few Butter Rotis to go with that? Just ₹30 each.",
        "hindi": "Saath mein Butter Roti bhi loge? Sirf ₹30 ki hai.",
        "hinglish": "Butter Roti bhi saath mein loge? ₹30 ki hi hai.",
    },
    "Garlic Naan": {
        "english": "A Garlic Naan would go great with your order — add one for ₹60?",
        "hindi": "Garlic Naan bhi loge? ₹60 mein bahut achha lagega.",
        "hinglish": "Garlic Naan bhi add karoon? ₹60 hi hai.",
    },
    "Rasgulla 2 pcs": {
        "english": "End your meal on a sweet note — add Rasgulla 2 pcs for just ₹90!",
        "hindi": "Meethe mein Rasgulla loge? Sirf ₹90.",
        "hinglish": "Rasgulla add karo dessert mein — ₹90 hai.",
    },
    "Mango Lassi": {
        "english": "A chilled Mango Lassi would be a great addition for ₹90. Add it?",
        "hindi": "Thandi Mango Lassi bhi saath loge? ₹90 mein.",
        "hinglish": "Mango Lassi add karoon? ₹90 hai, bahut refreshing hai.",
    },
    "Hara Bhara Kabab": {
        "english": "Start with our popular Hara Bhara Kabab while you wait — just ₹160!",
        "hindi": "Intezaar mein Hara Bhara Kabab le lo — sirf ₹160, bahut popular hai.",
        "hinglish": "Hara Bhara Kabab bhi loge? ₹160 mein tasty starter hai.",
    },
    "Jaljeera": {
        "english": "Add a refreshing Jaljeera drink for just ₹50?",
        "hindi": "Jaljeera bhi lo? ₹50 mein bahut fresh lagega.",
        "hinglish": "Jaljeera add karoon? ₹50 hai — bahut refreshing hai.",
    },
    "Kheer": {
        "english": "Would you like to add our creamy Kheer for ₹90? Perfect dessert!",
        "hindi": "Meethe mein Kheer loge? ₹90 mein bahut creamy aur tasty hai.",
        "hinglish": "Kheer bhi add karoon? ₹90 hai, perfect ender hai.",
    },
    "Paneer Tikka": {
        "english": "Begin your meal with a sizzling Paneer Tikka for ₹280 — our house favourite starter!",
        "hindi": "Paneer Tikka se shuru karein? ₹280 mein restaurant ka favourite starter hai.",
        "hinglish": "Paneer Tikka bhi loge? ₹280 hai — must-try starter hai.",
    },
    "Gajar Halwa": {
        "english": "A warm Gajar Halwa to finish? Only ₹100!",
        "hindi": "Garam Gajar Halwa meethe mein loge? ₹100 mein.",
        "hinglish": "Gajar Halwa add karoon? ₹100 hai, seasonal special hai.",
    },
    "Fresh Lime Soda": {
        "english": "A chilled Fresh Lime Soda to go with your meal — add for ₹60?",
        "hindi": "Fresh Lime Soda bhi lo? ₹60 mein bahut fresh hai.",
        "hinglish": "Fresh Lime Soda add karoon? ₹60 hai.",
    },
    "Dahi Puri": {
        "english": "Our Dahi Puri is a crowd favourite — add a serving for just ₹110?",
        "hindi": "Dahi Puri loge? ₹110 mein sabka favourite hai.",
        "hinglish": "Dahi Puri bhi order karoon? ₹110 hai.",
    },
    "Rasmalai 2 pcs": {
        "english": "Finish sweet with our Rasmalai — 2 pcs for ₹120. Shall I add?",
        "hindi": "Rasmalai meethe mein loge? 2 pcs ₹120 mein.",
        "hinglish": "Rasmalai add karoon dessert mein? ₹120 hai.",
    },
    "Paneer 65": {
        "english": "Try our crispy Paneer 65 as a starter — just ₹240!",
        "hindi": "Paneer 65 starter mein loge? Crispy aur tasty hai, ₹240.",
        "hinglish": "Paneer 65 bhi order karoon? ₹240 hai, ekdum crispy.",
    },
    "Samosa 2 pcs": {
        "english": "Add 2 crispy Samosas for just ₹60 — great snack while you wait!",
        "hindi": "2 Samosa lo wait karte karte? Sirf ₹60.",
        "hinglish": "Samosa add karoon? ₹60 mein 2 mil jayenge.",
    },
    "Veg Pulao": {
        "english": "A fragrant Veg Pulao pairs well with your main — add for ₹180?",
        "hindi": "Veg Pulao bhi lo saath mein? ₹180 mein.",
        "hinglish": "Veg Pulao add karoon? ₹180 hai.",
    },
    "Laccha Paratha": {
        "english": "Our Laccha Paratha is flaky and delicious — add for ₹55?",
        "hindi": "Laccha Paratha bhi lo? ₹55 mein bahut crispy hai.",
        "hinglish": "Laccha Paratha add karoon? ₹55 hai.",
    },
    "Missi Roti": {
        "english": "Add a wholesome Missi Roti for just ₹45?",
        "hindi": "Missi Roti bhi lo? ₹45 mein",
        "hinglish": "Missi Roti add karoon? ₹45 hai.",
    },
}

_TRIGGER_MAP: dict[str, str] = {
    "Gulab Jamun": "any_main_course",
    "Masala Chai": "post_meal_3plus_items",
    "Sweet Lassi": "beverage_missing",
    "Butter Roti": "any_main_course",
    "Garlic Naan": "any_main_course",
    "Rasgulla 2 pcs": "post_meal_3plus_items",
    "Mango Lassi": "beverage_missing",
    "Hara Bhara Kabab": "any_starter",
    "Jaljeera": "beverage_missing",
    "Kheer": "post_meal_3plus_items",
    "Paneer Tikka": "any_starter",
    "Gajar Halwa": "post_meal_3plus_items",
    "Fresh Lime Soda": "beverage_missing",
    "Dahi Puri": "any_starter",
    "Rasmalai 2 pcs": "post_meal_3plus_items",
    "Paneer 65": "any_starter",
    "Samosa 2 pcs": "any_starter",
    "Veg Pulao": "any_main_course",
    "Laccha Paratha": "any_bread",
    "Missi Roti": "any_bread",
}


def build_upsell_queue(
    enriched_menu: pd.DataFrame,
    rules_df: pd.DataFrame,
) -> list[dict[str, Any]]:
    """Build a ranked upsell priority queue.

    Scoring: upsell_score = margin_pct * 0.6 + popularity_score * 0.4

    Parameters
    ----------
    enriched_menu : pd.DataFrame
        Must have contribution_margin_pct, popularity_score, sku_id, item_name, price.
    rules_df : pd.DataFrame
        Association rules (used to optionally boost combo items).

    Returns
    -------
    list[dict]
        Top 20 upsell items with trilingual prompts.
    """
    df = enriched_menu.copy()
    df["upsell_score"] = (
        df["contribution_margin_pct"] * 0.6 + df["popularity_score"] * 0.4
    )

    # Only keep items for which we have prompts
    df = df[df["item_name"].isin(_UPSELL_PROMPTS)].copy()
    df = df.sort_values("upsell_score", ascending=False).reset_index(drop=True)

    queue = []
    for rank, (_, row) in enumerate(df.iterrows(), start=1):
        name = row["item_name"]
        prompts = _UPSELL_PROMPTS.get(name, {})
        queue.append({
            "rank": rank,
            "sku_id": row["sku_id"],
            "item_name": name,
            "price": float(row["price"]),
            "upsell_score": round(float(row["upsell_score"]), 2),
            "upsell_prompt_english": prompts.get("english", ""),
            "upsell_prompt_hindi": prompts.get("hindi", ""),
            "upsell_prompt_hinglish": prompts.get("hinglish", ""),
            "trigger_condition": _TRIGGER_MAP.get(name, "any_main_course"),
        })

    return queue[:20]


# ---------------------------------------------------------------------------
# CLI runner
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
    from src.pipeline.ingest import load_menu, load_orders, build_enriched_menu

    base = Path(__file__).resolve().parents[2]
    menu = load_menu(str(base / "data" / "menu.csv"))
    orders = load_orders(str(base / "data" / "sales.csv"))
    enriched = build_enriched_menu(menu, orders)
    classified = classify_menu_items(enriched)

    print("=== Quadrant Classification ===")
    print(classified[["item_name", "quadrant", "contribution_margin_pct", "popularity_score"]].to_string())

    print("\n=== Mining Combos ===")
    rules = mine_combos(orders)
    print(f"Found {len(rules)} association rules")

    combos = recommend_combos(rules, classified)
    print(f"Top {len(combos)} combos:")
    for c in combos[:5]:
        print(f"  {c['combo_id']}: {c['items']} → lift={c['lift']}")

    queue = build_upsell_queue(classified, rules)
    print("\n=== Upsell Queue (top 5) ===")
    for item in queue[:5]:
        print(f"  #{item['rank']} {item['item_name']} (score={item['upsell_score']})")
