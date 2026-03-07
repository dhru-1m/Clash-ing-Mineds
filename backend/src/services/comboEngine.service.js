/**
 * Multi-Technique Combo Engine
 * ============================
 * Generates combo suggestions using 4 techniques:
 *   1. Apriori association rules (pair frequency, confidence, lift)
 *   2. Co-occurrence matrix (normalized item×item matrix)
 *   3. Content-based category pairing (natural meal structure)
 *   4. Margin scoring (higher-margin combos preferred)
 *
 * Falls back to heuristic combos when data is sparse.
 */

import {
    MIN_SUPPORT, MIN_CONFIDENCE, MIN_LIFT,
    MAX_COMBOS, DEFAULT_COMBO_DISCOUNT
} from '../config/constants.js';

// ═══════════════════════════════════════════════════════════════════════
// Step 1: Build transaction baskets
// ═══════════════════════════════════════════════════════════════════════

export const buildBaskets = (salesRecords) => {
    const orderMap = {};
    for (const record of salesRecords) {
        if (!orderMap[record.order_id]) orderMap[record.order_id] = new Set();
        orderMap[record.order_id].add(record.item_name);
    }
    return Object.values(orderMap).map(set => Array.from(set));
};

// ═══════════════════════════════════════════════════════════════════════
// Technique 1 — Apriori association rules (from scratch)
// ═══════════════════════════════════════════════════════════════════════

const countItemsets = (baskets, itemsets) => {
    const counts = {};
    for (const basket of baskets) {
        const basketSet = new Set(basket);
        for (const itemset of itemsets) {
            if (itemset.every(item => basketSet.has(item))) {
                const key = [...itemset].sort().join('||');
                counts[key] = (counts[key] || 0) + 1;
            }
        }
    }
    return counts;
};

export const runApriori = (baskets, minSupport = MIN_SUPPORT) => {
    const total = baskets.length;
    if (total === 0) return [];

    const minCount = Math.max(1, Math.ceil(minSupport * total));

    // Frequent singles
    const allItems = [...new Set(baskets.flat())];
    const singleCounts = countItemsets(baskets, allItems.map(i => [i]));
    const frequentSingles = Object.entries(singleCounts)
        .filter(([, count]) => count >= minCount)
        .map(([key]) => key);

    // Candidate pairs
    const pairs = [];
    for (let i = 0; i < frequentSingles.length; i++) {
        for (let j = i + 1; j < frequentSingles.length; j++) {
            pairs.push([frequentSingles[i], frequentSingles[j]]);
        }
    }
    const pairCounts = countItemsets(baskets, pairs);
    const frequentPairs = Object.entries(pairCounts)
        .filter(([, count]) => count >= minCount);

    // Build rules
    const rules = [];
    for (const [pairKey, pairCount] of frequentPairs) {
        const [itemA, itemB] = pairKey.split('||');
        const supportA = (singleCounts[itemA] || 0) / total;
        const supportB = (singleCounts[itemB] || 0) / total;
        const supportAB = pairCount / total;
        const confidenceAB = supportA > 0 ? supportAB / supportA : 0;
        const confidenceBA = supportB > 0 ? supportAB / supportB : 0;
        const liftVal = (supportA > 0 && supportB > 0) ? supportAB / (supportA * supportB) : 0;
        const confidence = Math.max(confidenceAB, confidenceBA);
        const antecedent = confidenceAB >= confidenceBA ? itemA : itemB;
        const consequent = confidenceAB >= confidenceBA ? itemB : itemA;

        rules.push({
            antecedent, consequent,
            support: parseFloat(supportAB.toFixed(4)),
            confidence: parseFloat(confidence.toFixed(4)),
            lift: parseFloat(liftVal.toFixed(4)),
            co_occurrence_count: pairCount
        });
    }

    return rules.sort((a, b) => b.lift - a.lift);
};

// ═══════════════════════════════════════════════════════════════════════
// Technique 2 — Co-occurrence matrix
// ═══════════════════════════════════════════════════════════════════════

const buildCooccurrenceMatrix = (baskets, itemNames) => {
    const idx = {};
    itemNames.forEach((name, i) => { idx[name] = i; });
    const n = itemNames.length;
    const matrix = Array.from({ length: n }, () => new Float64Array(n));

    for (const basket of baskets) {
        const unique = [...new Set(basket)].filter(i => i in idx);
        for (let i = 0; i < unique.length; i++) {
            for (let j = i + 1; j < unique.length; j++) {
                const a = idx[unique[i]], b = idx[unique[j]];
                matrix[a][b] += 1;
                matrix[b][a] += 1;
            }
        }
    }

    // Row-normalize
    for (let i = 0; i < n; i++) {
        let rowSum = 0;
        for (let j = 0; j < n; j++) rowSum += matrix[i][j];
        if (rowSum > 0) {
            for (let j = 0; j < n; j++) matrix[i][j] /= rowSum;
        }
    }
    return { matrix, idx };
};

// ═══════════════════════════════════════════════════════════════════════
// Technique 3 — Content-based category pairing score
// ═══════════════════════════════════════════════════════════════════════

const contentScore = (items, categoryMap) => {
    const cats = new Set(items.map(i => categoryMap[i]).filter(Boolean));

    if (cats.has('Starter') && cats.has('Main') && cats.has('Beverage')) return 20;
    if (cats.has('Main') && cats.has('Bread')) return 15;
    if (cats.has('Starter') && cats.has('Main')) return 14;
    if (cats.has('Main') && cats.has('Rice')) return 13;
    if (cats.has('Main') && cats.has('Dessert')) return 12;
    if (cats.has('Main') && cats.has('Beverage')) return 11;
    if (cats.has('Starter') && cats.has('Beverage')) return 10;
    if (cats.has('Dessert') && cats.has('Beverage')) return 8;
    if (cats.has('Starter') && cats.has('Dessert')) return 7;
    if (cats.size === 1 && items.length > 1) return 3;   // same category
    return 5; // default
};

// ═══════════════════════════════════════════════════════════════════════
// Composite scoring
// ═══════════════════════════════════════════════════════════════════════

const scoreCombo = (itemA, itemB, ruleMap, coocMatrix, coocIdx, classifiedItems) => {
    const categoryMap = {};
    const priceMap = {};
    const marginMap = {};
    for (const it of classifiedItems) {
        categoryMap[it.item_name] = it.category;
        priceMap[it.item_name] = it.selling_price;
        marginMap[it.item_name] = it.margin_pct || ((it.selling_price - (it.food_cost || 0)) / it.selling_price * 100);
    }

    // Association score (0-40)
    const key = [itemA, itemB].sort().join('||');
    const rule = ruleMap[key];
    let assocScore = 0;
    if (rule) {
        assocScore = Math.min(40, Math.max(0, (rule.lift - 1.0) * 20));
    }

    // Co-occurrence score (0-30)
    let coocScore = 0;
    if (coocIdx[itemA] !== undefined && coocIdx[itemB] !== undefined) {
        const val = coocMatrix[coocIdx[itemA]][coocIdx[itemB]];
        coocScore = Math.min(30, val * 100);
    }

    // Content score (0-20)
    const cScore = contentScore([itemA, itemB], categoryMap);

    // Margin score (0-10)
    const margA = marginMap[itemA] || 50;
    const margB = marginMap[itemB] || 50;
    const avgMargin = (margA + margB) / 2;
    const marginScore = Math.min(10, avgMargin / 10);

    const totalScore = assocScore + coocScore + cScore + marginScore;

    return {
        association_score: parseFloat(assocScore.toFixed(2)),
        cooccurrence_score: parseFloat(coocScore.toFixed(2)),
        content_score: parseFloat(cScore.toFixed(2)),
        margin_score: parseFloat(marginScore.toFixed(2)),
        total_score: parseFloat(totalScore.toFixed(2)),
        rule: rule || null
    };
};

// ═══════════════════════════════════════════════════════════════════════
// Smart combo name generator
// ═══════════════════════════════════════════════════════════════════════

const generateComboName = (itemA, itemB, classifiedItems) => {
    const getItem = (name) => classifiedItems.find(i => i.item_name === name);
    const a = getItem(itemA);
    const b = getItem(itemB);
    const catA = a?.category || '';
    const catB = b?.category || '';
    const cats = new Set([catA, catB]);

    if (cats.has('Starter') && cats.has('Main')) return `${(catA === 'Main' ? itemA : itemB).split(' ')[0]} Meal Deal`;
    if (cats.has('Main') && cats.has('Bread')) {
        const main = catA === 'Main' ? itemA : itemB;
        return `${main.split(' ')[0]} + Bread Combo`;
    }
    if (cats.has('Main') && cats.has('Rice')) {
        const main = catA === 'Main' ? itemA : itemB;
        return `${main.split(' ')[0]} + Rice Combo`;
    }
    if (cats.has('Main') && cats.has('Dessert')) return `${(catA === 'Main' ? itemA : itemB).split(' ')[0]} Sweet Finish`;
    if (cats.has('Main') && cats.has('Beverage')) {
        const main = catA === 'Main' ? itemA : itemB;
        return `${main.split(' ')[0]} + Drink Combo`;
    }
    if (cats.has('Starter') && cats.has('Beverage')) return 'Snack & Sip Combo';
    if (cats.has('Dessert') && cats.has('Beverage')) return 'Sweet Sip Combo';
    if (a?.label === 'Hidden Gem' || b?.label === 'Hidden Gem') return `${itemA.split(' ')[0]} Special Combo`;
    if (catA === catB) return `${catA} Duo`;
    return `${itemA.split(' ')[0]} + ${itemB.split(' ')[0]} Deal`;
};

// ═══════════════════════════════════════════════════════════════════════
// Fallback combos — heuristic category-based pairings
// ═══════════════════════════════════════════════════════════════════════

const FALLBACK_PAIRS = [
    ['Dal Makhani', 'Garlic Naan'],
    ['Paneer Butter Masala', 'Butter Roti'],
    ['Rajma Masala', 'Jeera Rice'],
    ['Palak Paneer', 'Laccha Paratha'],
    ['Chana Masala', 'Steamed Rice'],
    ['Hara Bhara Kabab', 'Masala Chai'],
    ['Paneer Tikka', 'Mango Lassi'],
    ['Kadai Paneer', 'Garlic Naan'],
    ['Dal Tadka', 'Steamed Rice'],
    ['Shahi Paneer', 'Butter Roti'],
    ['Veg Biryani', 'Mango Lassi'],
    ['Mixed Veg Curry', 'Jeera Rice'],
    ['Paneer Butter Masala', 'Gulab Jamun'],
    ['Aloo Tikki Chaat', 'Sweet Lassi'],
    ['Crispy Corn', 'Cold Coffee'],
];

// ═══════════════════════════════════════════════════════════════════════
// Main: Generate combos with pricing
// ═══════════════════════════════════════════════════════════════════════

export const generateCombos = (rules, classifiedItems, discountPct = DEFAULT_COMBO_DISCOUNT) => {
    try {
        console.log(`[ComboEngine] generateCombos called with ${rules.length} rules, ${classifiedItems.length} items.`);
        const priceMap = {};
        const costMap = {};
    const marginMap = {};
    const itemMap = {};
    const categoryMap = {};

    for (const item of classifiedItems) {
        priceMap[item.item_name] = item.selling_price;
        costMap[item.item_name] = item.food_cost || (item.selling_price - item.contribution_margin);
        marginMap[item.item_name] = item.contribution_margin;
        itemMap[item.item_name] = item;
        categoryMap[item.item_name] = item.category;
    }

    // Build rule lookup
    const ruleMap = {};
    for (const rule of rules) {
        const key = [rule.antecedent, rule.consequent].sort().join('||');
        ruleMap[key] = rule;
    }

    // Build co-occurrence matrix from rules (use co_occurrence_count)
    const itemNames = Object.keys(priceMap).sort();
    // We need baskets for cooccurrence, but we'll approximate from rules
    // Build a simple cooccurrence from rule co_occurrence_count
    const coocIdx = {};
    itemNames.forEach((name, i) => { coocIdx[name] = i; });
    const n = itemNames.length;
    const coocMatrix = Array.from({ length: n }, () => new Float64Array(n));

    for (const rule of rules) {
        const a = coocIdx[rule.antecedent];
        const b = coocIdx[rule.consequent];
        if (a !== undefined && b !== undefined) {
            coocMatrix[a][b] = rule.co_occurrence_count || 0;
            coocMatrix[b][a] = rule.co_occurrence_count || 0;
        }
    }
    // Row-normalize
    for (let i = 0; i < n; i++) {
        let rowSum = 0;
        for (let j = 0; j < n; j++) rowSum += coocMatrix[i][j];
        if (rowSum > 0) {
            for (let j = 0; j < n; j++) coocMatrix[i][j] /= rowSum;
        }
    }

    // Score ALL pairs from rules + fallback
    const scoredCombos = [];
    const seen = new Set();

    // 1. Score rule-based pairs
    for (const rule of rules) {
        const key = [rule.antecedent, rule.consequent].sort().join('||');
        if (seen.has(key)) continue;
        seen.add(key);

        if (!(rule.antecedent in priceMap) || !(rule.consequent in priceMap)) continue;

        const scores = scoreCombo(rule.antecedent, rule.consequent, ruleMap, coocMatrix, coocIdx, classifiedItems);
        scoredCombos.push({ itemA: rule.antecedent, itemB: rule.consequent, scores, rule });
    }

    // 2. Add cross-category pairs from menu items (top 25 by margin)
    const topItems = classifiedItems
        .slice()
        .sort((a, b) => (b.margin_pct || 0) - (a.margin_pct || 0))
        .slice(0, 25);

    for (let i = 0; i < topItems.length; i++) {
        for (let j = i + 1; j < topItems.length; j++) {
            const a = topItems[i].item_name;
            const b = topItems[j].item_name;
            if (categoryMap[a] === categoryMap[b]) continue; // skip same category
            const key = [a, b].sort().join('||');
            if (seen.has(key)) continue;
            seen.add(key);

            const scores = scoreCombo(a, b, ruleMap, coocMatrix, coocIdx, classifiedItems);
            if (scores.total_score >= 15) {
                scoredCombos.push({ itemA: a, itemB: b, scores, rule: null });
            }
        }
    }

    // 3. Add fallback pairs
    for (const [a, b] of FALLBACK_PAIRS) {
        if (!(a in priceMap) || !(b in priceMap)) continue;
        const key = [a, b].sort().join('||');
        if (seen.has(key)) continue;
        seen.add(key);

        const scores = scoreCombo(a, b, ruleMap, coocMatrix, coocIdx, classifiedItems);
        scoredCombos.push({ itemA: a, itemB: b, scores, rule: null });
    }

    // Sort by total_score descending
    scoredCombos.sort((a, b) => b.scores.total_score - a.scores.total_score);

    // Build combo objects
    let comboIndex = 0;
    const combos = [];

    for (const { itemA, itemB, scores, rule } of scoredCombos) {
        if (combos.length >= MAX_COMBOS) break;
        comboIndex++;

        const normalPrice = (priceMap[itemA] || 0) + (priceMap[itemB] || 0);
        const comboPrice = Math.round(normalPrice * (1 - discountPct));
        const saving = normalPrice - comboPrice;
        const totalMargin = (marginMap[itemA] || 0) + (marginMap[itemB] || 0);
        const comboMargin = totalMargin - saving;
        const comboMarginPct = comboPrice > 0 ? (comboMargin / comboPrice) * 100 : 0;

        // Skip if negative margin
        if (comboMarginPct < 30) continue;

        const confidence = rule?.confidence || scores.association_score / 40 * 0.3;
        const lift = rule?.lift || 1.0 + scores.total_score / 50;
        const coOccCount = rule?.co_occurrence_count || 0;

        const strength = lift >= 2.0 ? 'strong'
            : lift >= 1.5 ? 'moderate'
                : scores.total_score >= 25 ? 'moderate'
                    : 'weak';

        const projectedMonthlyUplift = Math.round(
            Math.max(coOccCount, 5) * saving * 0.15
        );

        const antecedentItem = itemMap[itemA] || { item_name: itemA, selling_price: 0, food_cost: 0, contribution_margin: 0, category: '', label: '' };
        const consequentItem = itemMap[itemB] || { item_name: itemB, selling_price: 0, food_cost: 0, contribution_margin: 0, category: '', label: '' };

        combos.push({
            combo_id: `combo_${String(comboIndex).padStart(3, '0')}`,
            combo_name: generateComboName(itemA, itemB, classifiedItems),
            items: [
                { item_name: antecedentItem.item_name, category: antecedentItem.category, selling_price: antecedentItem.selling_price, food_cost: costMap[itemA] || 0, contribution_margin: antecedentItem.contribution_margin, label: antecedentItem.label },
                { item_name: consequentItem.item_name, category: consequentItem.category, selling_price: consequentItem.selling_price, food_cost: costMap[itemB] || 0, contribution_margin: consequentItem.contribution_margin, label: consequentItem.label }
            ],
            pricing: {
                normal_price: normalPrice,
                combo_price: comboPrice,
                customer_saving: saving,
                discount_pct: parseFloat((discountPct * 100).toFixed(1)),
                combo_margin: parseFloat(comboMargin.toFixed(2)),
                combo_margin_pct: parseFloat(comboMarginPct.toFixed(1))
            },
            stats: {
                confidence: parseFloat((confidence).toFixed(4)),
                lift: parseFloat((lift).toFixed(4)),
                co_occurrence_count: coOccCount,
                projected_monthly_uplift: projectedMonthlyUplift,
                scoring: {
                    association: scores.association_score,
                    cooccurrence: scores.cooccurrence_score,
                    content: scores.content_score,
                    margin: scores.margin_score,
                    total: scores.total_score
                }
            },
            strength
        });
    }

    return combos;
    } catch (err) {
        console.error('[ComboEngine] Error in generateCombos:', err);
        return [];
    }
};
