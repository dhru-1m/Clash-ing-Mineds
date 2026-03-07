"""
Combo Recommender Engine
========================
Generates smart combo-meal recommendations using three techniques:
  1. Association Rules (Apriori from scratch)
  2. Co-occurrence Matrix
  3. Content-Based Feature Matching

Dependencies: pandas, numpy, itertools, collections only.
"""

import pandas as pd
import numpy as np
from itertools import combinations
from collections import Counter


class ComboRecommender:
    """Recommends profitable combo deals from menu & sales data."""

    def __init__(self, menu_df: pd.DataFrame, sales_df: pd.DataFrame):
        self.menu_df = menu_df.copy()
        self.sales_df = sales_df.copy()

        # Build lookup helpers
        self.menu_items = list(self.menu_df["name"])
        self.price_map = dict(zip(self.menu_df["name"], self.menu_df["price"]))
        self.cost_map = dict(zip(self.menu_df["name"], self.menu_df["cost"]))
        self.category_map = dict(zip(self.menu_df["name"], self.menu_df["category"]))

        # Build transaction list: each transaction = set of unique items in an order
        self.transactions = (
            self.sales_df.groupby("order_id")["item_name"]
            .apply(lambda x: list(set(x)))
            .tolist()
        )
        self.n_transactions = len(self.transactions)

        # Count item frequencies across all orders
        self.item_freq = Counter()
        for txn in self.transactions:
            for item in txn:
                self.item_freq[item] += 1

        # Train all models
        self._train()

    # ------------------------------------------------------------------
    # Training
    # ------------------------------------------------------------------
    def _train(self):
        """Run all three training techniques."""
        self._train_association_rules()
        self._train_cooccurrence()
        self._train_content_features()

    # ---- TECHNIQUE 1: Apriori association rules ----------------------
    def _train_association_rules(self):
        """
        Implement Apriori from scratch.
        Count pair and triple frequencies using itertools.combinations.
        Calculate support, confidence, lift for each pair.
        Store valid rules:
            pair_rules   -> lift >= 1.2
            triple_rules -> support >= 0.002
        """
        n = self.n_transactions

        # --- Pair frequencies ---
        pair_counts: Counter = Counter()
        for txn in self.transactions:
            items_sorted = sorted(set(txn))
            for pair in combinations(items_sorted, 2):
                pair_counts[pair] += 1

        # --- Triple frequencies ---
        triple_counts: Counter = Counter()
        for txn in self.transactions:
            items_sorted = sorted(set(txn))
            if len(items_sorted) >= 3:
                for triple in combinations(items_sorted, 3):
                    triple_counts[triple] += 1

        # --- Pair rules (support, confidence, lift) ---
        self.pair_rules: dict = {}
        for (a, b), count in pair_counts.items():
            support = count / n
            freq_a = self.item_freq.get(a, 0)
            freq_b = self.item_freq.get(b, 0)
            if freq_a == 0 or freq_b == 0:
                continue
            confidence_a_to_b = count / freq_a
            confidence_b_to_a = count / freq_b
            expected = (freq_a / n) * (freq_b / n)
            lift = support / expected if expected > 0 else 0
            if lift >= 1.2:
                self.pair_rules[frozenset([a, b])] = {
                    "items": [a, b],
                    "support": support,
                    "confidence_a_b": confidence_a_to_b,
                    "confidence_b_a": confidence_b_to_a,
                    "lift": lift,
                }

        # --- Triple rules ---
        self.triple_rules: dict = {}
        for triple, count in triple_counts.items():
            support = count / n
            if support >= 0.002:
                self.triple_rules[frozenset(triple)] = {
                    "items": list(triple),
                    "support": support,
                    "count": count,
                }

    # ---- TECHNIQUE 2: Co-occurrence matrix ---------------------------
    def _train_cooccurrence(self):
        """
        Build symmetric item co-occurrence matrix using numpy.
        Normalize each row by row sum -> values 0 to 1.
        Store as self.cooccurrence_matrix (DataFrame, items x items).
        """
        items = sorted(self.menu_items)
        idx = {item: i for i, item in enumerate(items)}
        n_items = len(items)

        matrix = np.zeros((n_items, n_items), dtype=np.float64)

        for txn in self.transactions:
            unique_items = sorted(set(txn))
            for a, b in combinations(unique_items, 2):
                if a in idx and b in idx:
                    matrix[idx[a], idx[b]] += 1
                    matrix[idx[b], idx[a]] += 1

        # Normalize each row by row sum
        row_sums = matrix.sum(axis=1, keepdims=True)
        row_sums[row_sums == 0] = 1  # avoid division by zero
        matrix = matrix / row_sums

        self.cooccurrence_matrix = pd.DataFrame(matrix, index=items, columns=items)

    # ---- TECHNIQUE 3: Content-based features -------------------------
    def _train_content_features(self):
        """
        Build a feature vector per item:
            price_tier (low/mid/high), margin_pct,
            one-hot category flags (Starter/Main/Rice/Bread/Beverage/Dessert),
            is_paneer, is_rice_dish, is_sweet, is_drink
        Store as self.item_features (DataFrame).
        """
        rows = []
        for _, row in self.menu_df.iterrows():
            name = row["name"]
            price = row["price"]
            cost = row["cost"]
            category = row["category"]
            margin_pct = ((price - cost) / price) * 100 if price > 0 else 0

            # Price tier
            if price <= 100:
                price_tier = "low"
            elif price <= 200:
                price_tier = "mid"
            else:
                price_tier = "high"

            # One-hot category flags
            categories = ["Starter", "Main", "Rice", "Bread", "Beverage", "Dessert"]
            cat_flags = {f"cat_{c}": int(category == c) for c in categories}

            # Keyword-based flags
            name_lower = name.lower()
            is_paneer = int("paneer" in name_lower)
            is_rice_dish = int(
                "rice" in name_lower or "biryani" in name_lower or "pulao" in name_lower
            )
            is_sweet = int(
                any(
                    kw in name_lower
                    for kw in [
                        "gulab",
                        "rasmalai",
                        "halwa",
                        "kheer",
                        "rasgulla",
                        "kulfi",
                        "lassi",
                        "sweet",
                    ]
                )
            )
            is_drink = int(
                any(
                    kw in name_lower
                    for kw in [
                        "pepsi",
                        "chai",
                        "lassi",
                        "coffee",
                        "soda",
                        "jaljeera",
                    ]
                )
            )

            feat = {
                "name": name,
                "price_tier": price_tier,
                "margin_pct": margin_pct,
                "is_paneer": is_paneer,
                "is_rice_dish": is_rice_dish,
                "is_sweet": is_sweet,
                "is_drink": is_drink,
                **cat_flags,
            }
            rows.append(feat)

        self.item_features = pd.DataFrame(rows).set_index("name")

    # ------------------------------------------------------------------
    # Scoring
    # ------------------------------------------------------------------
    def _score_combo(self, items: list) -> dict:
        """
        Compute composite score (max 100):
            association_score  (0-40): based on lift from pair_rules
            cooccurrence_score (0-30): from cooccurrence_matrix
            content_score      (0-20): natural category pairing logic
            margin_score       (0-10): avg margin_pct of items / 10
        Return dict with all 4 scores + total_score.
        """
        # --- association_score (0-40) ---
        lifts = []
        for pair in combinations(items, 2):
            key = frozenset(pair)
            if key in self.pair_rules:
                lifts.append(self.pair_rules[key]["lift"])
        if lifts:
            avg_lift = sum(lifts) / len(lifts)
            # Normalize: lift of 1.2 -> ~0, lift of 3.0+ -> 40
            association_score = min(40, max(0, (avg_lift - 1.0) * 20))
        else:
            association_score = 0.0

        # --- cooccurrence_score (0-30) ---
        cooc_vals = []
        for a, b in combinations(items, 2):
            if (
                a in self.cooccurrence_matrix.index
                and b in self.cooccurrence_matrix.columns
            ):
                cooc_vals.append(self.cooccurrence_matrix.loc[a, b])
        if cooc_vals:
            avg_cooc = sum(cooc_vals) / len(cooc_vals)
            cooccurrence_score = min(30, avg_cooc * 100)
        else:
            cooccurrence_score = 0.0

        # --- content_score (0-20) ---
        cats = set()
        for item in items:
            cat = self.category_map.get(item)
            if cat:
                cats.add(cat)

        content_score = 0.0
        if {"Starter", "Main", "Beverage"}.issubset(cats):
            content_score = 20
        elif {"Main", "Bread"}.issubset(cats):
            content_score = max(content_score, 15)
        elif {"Main", "Dessert"}.issubset(cats):
            content_score = max(content_score, 12)
        elif {"Starter", "Main"}.issubset(cats):
            content_score = max(content_score, 14)
        elif {"Starter", "Beverage"}.issubset(cats):
            content_score = max(content_score, 10)
        elif {"Main", "Rice"}.issubset(cats):
            content_score = max(content_score, 13)
        elif {"Main", "Beverage"}.issubset(cats):
            content_score = max(content_score, 11)

        # Same category penalty
        if len(cats) == 1 and len(items) > 1:
            content_score = 3

        # --- margin_score (0-10) ---
        margins = []
        for item in items:
            if item in self.item_features.index:
                margins.append(self.item_features.loc[item, "margin_pct"])
        if margins:
            avg_margin = sum(margins) / len(margins)
            margin_score = min(10, avg_margin / 10)
        else:
            margin_score = 0.0

        total_score = association_score + cooccurrence_score + content_score + margin_score

        return {
            "association_score": round(association_score, 2),
            "cooccurrence_score": round(cooccurrence_score, 2),
            "content_score": round(content_score, 2),
            "margin_score": round(margin_score, 2),
            "total_score": round(total_score, 2),
        }

    # ------------------------------------------------------------------
    # Combo deal builder
    # ------------------------------------------------------------------
    def _build_combo_deal(self, items: list, score_data: dict) -> dict | None:
        """
        Calculate pricing:
            2 items -> 10% discount
            3 items -> 12% discount
        Skip if combo_margin < 45%.
        Auto-generate combo_name and reason string.
        """
        n_items = len(items)
        discount = 0.10 if n_items == 2 else 0.12

        normal_price = sum(self.price_map.get(it, 0) for it in items)
        total_cost = sum(self.cost_map.get(it, 0) for it in items)
        combo_price = round(normal_price * (1 - discount))
        customer_saves = normal_price - combo_price

        if combo_price == 0:
            return None
        combo_margin_pct = round(((combo_price - total_cost) / combo_price) * 100, 1)

        if combo_margin_pct < 45:
            return None

        # Auto-generate combo name based on category mix
        cats = [self.category_map.get(it, "Item") for it in items]
        cat_set = set(cats)
        if cat_set == {"Starter", "Main", "Beverage"}:
            combo_name = "Complete Meal Deal"
        elif "Main" in cat_set and "Bread" in cat_set:
            combo_name = "Curry & Bread Combo"
        elif "Main" in cat_set and "Rice" in cat_set:
            combo_name = "Curry & Rice Combo"
        elif "Main" in cat_set and "Dessert" in cat_set:
            combo_name = "Main + Sweet Treat"
        elif "Starter" in cat_set and "Main" in cat_set:
            combo_name = "Starter & Main Combo"
        elif "Starter" in cat_set and "Beverage" in cat_set:
            combo_name = "Snack & Sip Combo"
        elif "Dessert" in cat_set and "Beverage" in cat_set:
            combo_name = "Dessert & Drink Combo"
        elif len(cat_set) == 1:
            combo_name = f"{cats[0]} Duo" if n_items == 2 else f"{cats[0]} Trio"
        else:
            combo_name = "Special Combo"

        # Auto-generate reason string from highest scoring component
        scores = {
            "Frequently ordered together": score_data["association_score"],
            "Strong co-occurrence in orders": score_data["cooccurrence_score"],
            "Natural category pairing": score_data["content_score"],
            "High profit margin": score_data["margin_score"],
        }
        reason = max(scores, key=scores.get)

        combo_id = "COMBO_" + "_".join(
            it.replace(" ", "")[:5].upper() for it in items
        )

        return {
            "combo_id": combo_id,
            "combo_name": combo_name,
            "items": items,
            "item_count": n_items,
            "normal_price": normal_price,
            "combo_price": combo_price,
            "customer_saves": customer_saves,
            "combo_margin_pct": combo_margin_pct,
            "total_score": score_data["total_score"],
            "reason": reason,
        }

    # ------------------------------------------------------------------
    # Public Methods
    # ------------------------------------------------------------------
    def recommend(self, n: int = 10) -> list:
        """
        Generate all 2-item pairs from full menu.
        Generate 3-item combos from top 20 most ordered items only.
        Score all -> filter total_score < 20 -> build deals -> deduplicate -> return top N.
        """
        candidates = []

        # All 2-item pairs from full menu
        for pair in combinations(self.menu_items, 2):
            items = list(pair)
            score_data = self._score_combo(items)
            if score_data["total_score"] >= 20:
                deal = self._build_combo_deal(items, score_data)
                if deal:
                    candidates.append(deal)

        # 3-item combos from top 20 most ordered items
        top_20 = [item for item, _ in self.item_freq.most_common(20) if item in self.menu_items]
        for triple in combinations(top_20, 3):
            items = list(triple)
            score_data = self._score_combo(items)
            if score_data["total_score"] >= 20:
                deal = self._build_combo_deal(items, score_data)
                if deal:
                    candidates.append(deal)

        # Deduplicate by combo_id
        seen = set()
        unique = []
        for deal in candidates:
            if deal["combo_id"] not in seen:
                seen.add(deal["combo_id"])
                unique.append(deal)

        # Sort by total_score descending and return top N
        unique.sort(key=lambda x: x["total_score"], reverse=True)
        return unique[:n]

    def recommend_for_item(self, item_name: str, n: int = 5) -> list:
        """
        Given one item already ordered, suggest what to add.
        Use cooccurrence_matrix row + pair_rules to find best companions.
        Return top N scored 2-item deals including the given item.
        """
        if item_name not in self.cooccurrence_matrix.index:
            return []

        # Get co-occurrence scores for this item
        cooc_row = self.cooccurrence_matrix.loc[item_name]
        companion_scores = cooc_row[cooc_row > 0].sort_values(ascending=False)

        # Also consider pair_rules for boost
        rule_companions = {}
        for key, rule in self.pair_rules.items():
            if item_name in key:
                other = [it for it in rule["items"] if it != item_name][0]
                rule_companions[other] = rule["lift"]

        # Merge candidates from cooccurrence and rules
        all_companions = set(companion_scores.index.tolist()) | set(rule_companions.keys())

        candidates = []
        for companion in all_companions:
            if companion == item_name:
                continue
            if companion not in self.menu_items:
                continue
            items = [item_name, companion]
            score_data = self._score_combo(items)
            deal = self._build_combo_deal(items, score_data)
            if deal:
                candidates.append(deal)

        candidates.sort(key=lambda x: x["total_score"], reverse=True)
        return candidates[:n]

    def get_hidden_gem_combos(self, n: int = 5) -> list:
        """
        Hidden gem = margin_pct > 60 AND popularity < 30th percentile.
        Pair each hidden gem with a popular item (popularity > 60th percentile).
        Return top N sorted by margin_pct.
        """
        # Calculate popularity thresholds
        all_freqs = [self.item_freq.get(item, 0) for item in self.menu_items]
        p30 = np.percentile(all_freqs, 30) if all_freqs else 0
        p60 = np.percentile(all_freqs, 60) if all_freqs else 0

        # Identify hidden gems and popular items
        hidden_gems = []
        popular_items = []

        for item in self.menu_items:
            freq = self.item_freq.get(item, 0)
            margin = self.item_features.loc[item, "margin_pct"] if item in self.item_features.index else 0
            if margin > 60 and freq < p30:
                hidden_gems.append(item)
            if freq > p60:
                popular_items.append(item)

        # Pair each hidden gem with a popular item
        candidates = []
        for gem in hidden_gems:
            for pop in popular_items:
                if gem == pop:
                    continue
                items = [gem, pop]
                score_data = self._score_combo(items)
                deal = self._build_combo_deal(items, score_data)
                if deal:
                    candidates.append(deal)

        # Sort by combo_margin_pct descending
        candidates.sort(key=lambda x: x["combo_margin_pct"], reverse=True)
        return candidates[:n]


# ======================================================================
# Main block
# ======================================================================
if __name__ == "__main__":
    import os

    # Resolve paths relative to project root (one level up from flask_app/)
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    menu_path = os.path.join(base_dir, "data", "menu.csv")
    sales_path = os.path.join(base_dir, "data", "sales.csv")

    menu_df = pd.read_csv(menu_path)
    sales_df = pd.read_csv(sales_path)

    recommender = ComboRecommender(menu_df, sales_df)

    # ---- Top 10 recommended combos ------------------------------------
    print("=" * 70)
    print("TOP 10 RECOMMENDED COMBOS")
    print("=" * 70)
    for i, deal in enumerate(recommender.recommend(n=10), 1):
        print(f"\n#{i}  {deal['combo_name']}")
        print(f"    Items       : {', '.join(deal['items'])}")
        print(f"    Normal ₹{deal['normal_price']}  →  Combo ₹{deal['combo_price']}  (Save ₹{deal['customer_saves']})")
        print(f"    Margin      : {deal['combo_margin_pct']}%")
        print(f"    Score       : {deal['total_score']}")
        print(f"    Reason      : {deal['reason']}")

    # ---- Top 5 for "Veg Biryani" --------------------------------------
    print("\n" + "=" * 70)
    print("TOP 5 COMBOS WITH VEG BIRYANI")
    print("=" * 70)
    for i, deal in enumerate(recommender.recommend_for_item("Veg Biryani", n=5), 1):
        print(f"\n#{i}  {deal['combo_name']}")
        print(f"    Items       : {', '.join(deal['items'])}")
        print(f"    Normal ₹{deal['normal_price']}  →  Combo ₹{deal['combo_price']}  (Save ₹{deal['customer_saves']})")
        print(f"    Margin      : {deal['combo_margin_pct']}%")
        print(f"    Score       : {deal['total_score']}")
        print(f"    Reason      : {deal['reason']}")

    # ---- Top 5 hidden gem combos --------------------------------------
    print("\n" + "=" * 70)
    print("TOP 5 HIDDEN GEM COMBOS")
    print("=" * 70)
    for i, deal in enumerate(recommender.get_hidden_gem_combos(n=5), 1):
        print(f"\n#{i}  {deal['combo_name']}")
        print(f"    Items       : {', '.join(deal['items'])}")
        print(f"    Normal ₹{deal['normal_price']}  →  Combo ₹{deal['combo_price']}  (Save ₹{deal['customer_saves']})")
        print(f"    Margin      : {deal['combo_margin_pct']}%")
        print(f"    Score       : {deal['total_score']}")
        print(f"    Reason      : {deal['reason']}")
