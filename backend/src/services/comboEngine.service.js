import { MIN_SUPPORT, MIN_CONFIDENCE, MIN_LIFT, MAX_COMBOS, DEFAULT_COMBO_DISCOUNT } from '../config/constants.js';

// Step 1: Build transaction baskets (one array of item_names per order)
export const buildBaskets = (salesRecords) => {
    const orderMap = {};
    for (const record of salesRecords) {
        if (!orderMap[record.order_id]) orderMap[record.order_id] = new Set();
        orderMap[record.order_id].add(record.item_name);
    }
    return Object.values(orderMap).map(set => Array.from(set));
};

// Step 2: Count itemset frequency
const countFrequent = (baskets, itemsets) => {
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

// Step 3: Generate candidate pairs from frequent singles
const getCandidatePairs = (frequentItems) => {
    const pairs = [];
    for (let i = 0; i < frequentItems.length; i++) {
        for (let j = i + 1; j < frequentItems.length; j++) {
            pairs.push([frequentItems[i], frequentItems[j]]);
        }
    }
    return pairs;
};

// Step 4: Full Apriori pipeline
export const runApriori = (baskets, minSupport = MIN_SUPPORT) => {
    const totalTransactions = baskets.length;
    if (totalTransactions === 0) return [];

    const minCount = Math.ceil(minSupport * totalTransactions);

    const allItems = [...new Set(baskets.flat())];

    const singleCounts = countFrequent(baskets, allItems.map(i => [i]));
    const frequentSingles = Object.entries(singleCounts)
        .filter(([, count]) => count >= minCount)
        .map(([key]) => key);

    const pairs = getCandidatePairs(frequentSingles);
    const pairCounts = countFrequent(baskets, pairs);
    const frequentPairs = Object.entries(pairCounts)
        .filter(([, count]) => count >= minCount);

    const rules = [];
    for (const [pairKey, pairCount] of frequentPairs) {
        const [itemA, itemB] = pairKey.split('||');
        const supportA = (singleCounts[itemA] || 0) / totalTransactions;
        const supportB = (singleCounts[itemB] || 0) / totalTransactions;
        const supportAB = pairCount / totalTransactions;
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

// Smart combo name generator
const generateComboName = (itemA, itemB, classifiedItems) => {
    const getItem = (name) => classifiedItems.find(i => i.item_name === name);
    const a = getItem(itemA);
    const b = getItem(itemB);
    const catA = a?.category || '';
    const catB = b?.category || '';

    if (catA.includes('Main') || catB.includes('Main')) {
        const main = catA.includes('Main') ? itemA : itemB;
        return `${main.split(' ')[0]} Meal Deal`;
    }
    if (catA.includes('Starter') || catB.includes('Starter')) return 'Starter Combo';
    if (a?.label === 'Hidden Gem' || b?.label === 'Hidden Gem') return `${itemA} Special Combo`;
    if (catA.includes('Drink') || catB.includes('Drink') || catA.includes('Beverage') || catB.includes('Beverage')) {
        const food = catA.includes('Drink') || catA.includes('Beverage') ? itemB : itemA;
        return `${food.split(' ')[0]} + Drink Combo`;
    }
    return `${itemA.split(' ')[0]} + ${itemB.split(' ')[0]} Deal`;
};

// Step 5: Generate combo suggestions with pricing, strength, and uplift
export const generateCombos = (rules, classifiedItems, discountPct = DEFAULT_COMBO_DISCOUNT) => {
    const priceMap = {};
    const costMap = {};
    const marginMap = {};
    const itemMap = {};

    for (const item of classifiedItems) {
        priceMap[item.item_name] = item.selling_price;
        costMap[item.item_name] = item.food_cost || (item.selling_price - item.contribution_margin);
        marginMap[item.item_name] = item.contribution_margin;
        itemMap[item.item_name] = item;
    }

    let comboIndex = 0;
    return rules
        .filter(rule => rule.lift > MIN_LIFT && rule.confidence > MIN_CONFIDENCE)
        .slice(0, MAX_COMBOS)
        .map(rule => {
            comboIndex++;
            const normalPrice = (priceMap[rule.antecedent] || 0) + (priceMap[rule.consequent] || 0);
            const comboPrice = Math.round(normalPrice * (1 - discountPct));
            const saving = normalPrice - comboPrice;
            const totalMargin = (marginMap[rule.antecedent] || 0) + (marginMap[rule.consequent] || 0);
            const comboMargin = totalMargin - saving;
            const comboMarginPct = comboPrice > 0 ? (comboMargin / comboPrice) * 100 : 0;

            const strength = rule.lift >= 2.0 ? 'strong'
                : rule.lift >= 1.5 ? 'moderate'
                    : 'weak';

            const projectedMonthlyUplift = Math.round(rule.co_occurrence_count * saving * 0.15);

            const antecedentItem = itemMap[rule.antecedent] || { item_name: rule.antecedent, selling_price: 0, food_cost: 0, contribution_margin: 0, category: '', label: '' };
            const consequentItem = itemMap[rule.consequent] || { item_name: rule.consequent, selling_price: 0, food_cost: 0, contribution_margin: 0, category: '', label: '' };

            return {
                combo_id: `combo_${String(comboIndex).padStart(3, '0')}`,
                combo_name: generateComboName(rule.antecedent, rule.consequent, classifiedItems),
                items: [
                    { item_name: antecedentItem.item_name, category: antecedentItem.category, selling_price: antecedentItem.selling_price, food_cost: costMap[rule.antecedent] || 0, contribution_margin: antecedentItem.contribution_margin, label: antecedentItem.label },
                    { item_name: consequentItem.item_name, category: consequentItem.category, selling_price: consequentItem.selling_price, food_cost: costMap[rule.consequent] || 0, contribution_margin: consequentItem.contribution_margin, label: consequentItem.label }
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
                    confidence: rule.confidence,
                    lift: rule.lift,
                    co_occurrence_count: rule.co_occurrence_count,
                    projected_monthly_uplift: projectedMonthlyUplift
                },
                strength
            };
        });
};
