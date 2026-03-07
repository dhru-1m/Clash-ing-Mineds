/**
 * Price Optimization Engine — 5 Techniques
 * ==========================================
 * 1. Rule-Based (label-driven adjustments)
 * 2. Market Benchmark (compare to market averages)
 * 3. Dynamic Pricing (peak/off-peak hour windows)
 * 4. Price Elasticity (demand sensitivity estimation)
 * 5. Psychological Pricing (charm prices: ₹99, ₹149, ₹199, etc.)
 *
 * Also includes:
 *   - Menu Engineering quadrant (Star/Puzzle/Plowhorse/Dog)
 *   - AOV impact estimation
 */

import {
    MARKET_BENCHMARKS,
    RISK_ITEM_INCREASE,
    HIDDEN_GEM_DISCOUNT,
    DEAD_WEIGHT_INCREASE,
    PEAK_SURGE,
    OFF_PEAK_DISCOUNT,
    MARKET_HEADROOM_FACTOR
} from '../config/constants.js';

// ═══════════════════════════════════════════════════════════════════════
// Charm price table for psychological pricing
// ═══════════════════════════════════════════════════════════════════════
const CHARM_PRICES = [
    29, 39, 49, 59, 69, 79, 89, 99,
    119, 129, 139, 149, 159, 169, 179, 189, 199,
    219, 229, 249, 269, 279, 289, 299,
    319, 329, 349, 379, 399, 449, 499
];

const nearestCharmPrice = (price) => {
    let best = CHARM_PRICES[0];
    let bestDist = Math.abs(price - best);
    for (const cp of CHARM_PRICES) {
        const dist = Math.abs(price - cp);
        if (dist < bestDist) {
            bestDist = dist;
            best = cp;
        }
    }
    return best;
};

// ═══════════════════════════════════════════════════════════════════════
// Technique 1: Rule-Based Suggestion (label-driven)
// ═══════════════════════════════════════════════════════════════════════
const ruleBasedSuggestion = (item) => {
    const { label, selling_price } = item;

    if (label === 'Risk Item') {
        const newPrice = Math.round(selling_price * (1 + RISK_ITEM_INCREASE));
        return {
            technique: 'rule_based',
            new_price: newPrice,
            change_pct: RISK_ITEM_INCREASE * 100,
            rationale: `Risk Item — high demand justifies ${(RISK_ITEM_INCREASE * 100).toFixed(0)}% price increase to improve margins without significantly reducing orders.`
        };
    }
    if (label === 'Hidden Gem') {
        const newPrice = Math.round(selling_price * (1 - HIDDEN_GEM_DISCOUNT));
        return {
            technique: 'rule_based',
            new_price: newPrice,
            change_pct: -HIDDEN_GEM_DISCOUNT * 100,
            rationale: 'Hidden Gem — slight discount to drive volume on this high-margin item. Increased orders will more than offset the price reduction.'
        };
    }
    if (label === 'Dead Weight') {
        const newPrice = Math.round(selling_price * (1 + DEAD_WEIGHT_INCREASE));
        return {
            technique: 'rule_based',
            new_price: newPrice,
            change_pct: DEAD_WEIGHT_INCREASE * 100,
            rationale: 'Dead Weight — low demand regardless. Increase margin on existing sales or consider removal from menu.'
        };
    }
    return {
        technique: 'rule_based',
        new_price: selling_price,
        change_pct: 0,
        rationale: 'Star performer — optimal pricing. Maintain current price to preserve demand and margin balance.'
    };
};

// ═══════════════════════════════════════════════════════════════════════
// Technique 2: Market Benchmarking
// ═══════════════════════════════════════════════════════════════════════
const marketBenchmark = (item) => {
    const market = MARKET_BENCHMARKS[item.item_name];
    if (!market) return null;

    const { selling_price } = item;
    const range = market.max - market.min;
    const position = range > 0 ? (selling_price - market.min) / range : 0.5;

    if (position < 0.3) {
        const headroom = market.avg - selling_price;
        const newPrice = Math.round(selling_price + headroom * MARKET_HEADROOM_FACTOR);
        return {
            technique: 'market_benchmark',
            new_price: newPrice,
            market_position: 'bottom_30pct',
            market_avg: market.avg,
            headroom: parseFloat(headroom.toFixed(0)),
            rationale: `Priced in bottom 30% of market (₹${market.min}–₹${market.max}, avg ₹${market.avg}). Room to raise by ₹${headroom.toFixed(0)} toward market average.`
        };
    }
    if (position > 0.7) {
        return {
            technique: 'market_benchmark',
            new_price: selling_price,
            market_position: 'top_30pct',
            market_avg: market.avg,
            headroom: 0,
            rationale: `Premium priced (top 30% of market range ₹${market.min}–₹${market.max}). Justify with quality or consider slight reduction.`
        };
    }
    return {
        technique: 'market_benchmark',
        new_price: selling_price,
        market_position: 'mid_market',
        market_avg: market.avg,
        headroom: 0,
        rationale: `Competitively priced within market range (₹${market.min}–₹${market.max}, avg ₹${market.avg}). No change needed.`
    };
};

// ═══════════════════════════════════════════════════════════════════════
// Technique 3: Dynamic Pricing Windows
// ═══════════════════════════════════════════════════════════════════════
const dynamicPricingWindows = (item, hourlyData) => {
    if (!hourlyData || Object.keys(hourlyData).length === 0) return null;

    const peakHours = Object.entries(hourlyData)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 4)
        .map(([hour]) => parseInt(hour));

    const peakPrice = Math.round(item.selling_price * (1 + PEAK_SURGE));
    const offPeakPrice = Math.round(item.selling_price * (1 - OFF_PEAK_DISCOUNT));

    return {
        technique: 'dynamic_pricing',
        new_price: peakPrice,
        peak_hours: peakHours,
        peak_price: peakPrice,
        off_peak_price: offPeakPrice,
        rationale: `Dynamic pricing: ₹${peakPrice} during peak hours (${peakHours.join(', ')}:00) and ₹${offPeakPrice} off-peak to drive traffic. Based on hourly sales velocity patterns.`
    };
};

// ═══════════════════════════════════════════════════════════════════════
// Technique 4: Price Elasticity Estimation
// ═══════════════════════════════════════════════════════════════════════
const priceElasticityAnalysis = (item, allItems) => {
    const { selling_price, category, units_sold = 0 } = item;

    // Estimate elasticity by comparing within-category price vs sales
    const sameCategory = allItems.filter(i => i.category === category && i.units_sold > 0);
    if (sameCategory.length < 2) {
        return {
            technique: 'price_elasticity',
            new_price: selling_price,
            elasticity: 'unknown',
            rationale: 'Insufficient within-category data to estimate price elasticity.'
        };
    }

    // Calculate avg price and avg units in category
    const avgPrice = sameCategory.reduce((s, i) => s + i.selling_price, 0) / sameCategory.length;
    const avgUnits = sameCategory.reduce((s, i) => s + (i.units_sold || 0), 0) / sameCategory.length;

    // Price ratio (item price / category avg price)
    const priceRatio = selling_price / avgPrice;
    // Demand ratio (item units / category avg units)
    const demandRatio = avgUnits > 0 ? (units_sold / avgUnits) : 1;

    let elasticity, newPrice, rationale;

    if (priceRatio <= 0.85 && demandRatio > 1.2) {
        // Underpriced + high demand → inelastic, can raise
        elasticity = 'inelastic';
        const increase = Math.min(0.12, (1 - priceRatio) * 0.5);
        newPrice = Math.round(selling_price * (1 + increase));
        rationale = `Inelastic demand detected — priced ${((1 - priceRatio) * 100).toFixed(0)}% below category avg (₹${Math.round(avgPrice)}) with ${((demandRatio - 1) * 100).toFixed(0)}% above-average sales. Safe to increase by ${(increase * 100).toFixed(0)}%.`;
    } else if (priceRatio > 1.15 && demandRatio < 0.7) {
        // Overpriced + low demand → elastic, should lower
        elasticity = 'elastic';
        const decrease = Math.min(0.10, (priceRatio - 1) * 0.4);
        newPrice = Math.round(selling_price * (1 - decrease));
        rationale = `Elastic demand — priced ${((priceRatio - 1) * 100).toFixed(0)}% above category avg with ${((1 - demandRatio) * 100).toFixed(0)}% below-average sales. Recommend ${(decrease * 100).toFixed(0)}% reduction to stimulate demand.`;
    } else {
        elasticity = 'neutral';
        newPrice = selling_price;
        rationale = `Neutral elasticity — price and demand are proportional within category. Current pricing is well-calibrated.`;
    }

    return {
        technique: 'price_elasticity',
        new_price: newPrice,
        elasticity,
        price_ratio: parseFloat(priceRatio.toFixed(2)),
        demand_ratio: parseFloat(demandRatio.toFixed(2)),
        rationale
    };
};

// ═══════════════════════════════════════════════════════════════════════
// Technique 5: Psychological Pricing
// ═══════════════════════════════════════════════════════════════════════
const psychologicalPricing = (item) => {
    const { selling_price } = item;
    const charm = nearestCharmPrice(selling_price);
    const change = charm - selling_price;
    const changePct = selling_price > 0 ? (change / selling_price) * 100 : 0;

    let rationale;
    if (change === 0) {
        rationale = `Already at a charm price point (₹${charm}). No adjustment needed.`;
    } else if (change < 0) {
        rationale = `Drop from ₹${selling_price} to ₹${charm} — the "just-below" effect increases perceived value. Customers perceive ₹${charm} as significantly cheaper than ₹${selling_price}.`;
    } else {
        rationale = `Round up from ₹${selling_price} to ₹${charm} for a cleaner price point. Small increase (₹${change}) unlikely to affect demand.`;
    }

    return {
        technique: 'psychological_pricing',
        new_price: charm,
        change_pct: parseFloat(changePct.toFixed(1)),
        rationale
    };
};

// ═══════════════════════════════════════════════════════════════════════
// Menu Engineering Classification
// ═══════════════════════════════════════════════════════════════════════
const menuEngineeringQuadrant = (item, avgMargin, avgPopularity) => {
    const highMargin = (item.margin_pct || 0) > avgMargin;
    const highPop = (item.popularity_score || 0) > avgPopularity;

    if (highMargin && highPop) return { quadrant: 'Star', action: 'Maintain visibility and pricing — top performer.' };
    if (highMargin && !highPop) return { quadrant: 'Puzzle', action: 'High margin but low sales — promote via combos, featured placement, or staff recommendations.' };
    if (!highMargin && highPop) return { quadrant: 'Plowhorse', action: 'Sales volume is strong but margins are thin — increase price or reduce portion/cost.' };
    return { quadrant: 'Dog', action: 'Low margin AND low sales — consider menu removal, recipe rework, or heavy discounting to clear.' };
};

// ═══════════════════════════════════════════════════════════════════════
// Build hourly aggregation from sales records
// ═══════════════════════════════════════════════════════════════════════
export const buildHourlyData = (salesRecords) => {
    const hourlyMap = {};
    for (const record of salesRecords) {
        const hour = record.hour ?? new Date(record.date).getHours();
        if (!hourlyMap[record.item_name]) hourlyMap[record.item_name] = {};
        hourlyMap[record.item_name][hour] = (hourlyMap[record.item_name][hour] || 0) + record.quantity;
    }
    return hourlyMap;
};

// ═══════════════════════════════════════════════════════════════════════
// Combined Price Optimization — per item
// ═══════════════════════════════════════════════════════════════════════
export const optimizePrice = (item, hourlyData, allItems) => {
    // Run all 5 techniques
    const rule = ruleBasedSuggestion(item);
    const market = marketBenchmark(item);
    const dynamic = dynamicPricingWindows(item, hourlyData);
    const elasticity = priceElasticityAnalysis(item, allItems);
    const psych = psychologicalPricing(item);

    // Build strategies array (for frontend expansion)
    const strategies = [rule];
    if (market) strategies.push(market);
    if (dynamic) strategies.push(dynamic);
    strategies.push(elasticity);
    strategies.push(psych);

    // Determine final recommended price — weighted consensus
    const candidates = strategies
        .filter(s => s.new_price && s.new_price !== item.selling_price)
        .map(s => s.new_price);

    let finalPrice;
    if (candidates.length > 0) {
        // Use market-adjusted price first, then rule-based, then median of all
        if (market?.headroom > 0) {
            finalPrice = market.new_price;
        } else if (elasticity?.elasticity === 'inelastic') {
            finalPrice = elasticity.new_price;
        } else if (rule.new_price !== item.selling_price) {
            finalPrice = rule.new_price;
        } else {
            finalPrice = Math.round(candidates.reduce((a, b) => a + b, 0) / candidates.length);
        }
    } else {
        finalPrice = item.selling_price;
    }

    // Apply psychological rounding to final price
    const psychFinal = nearestCharmPrice(finalPrice);
    if (Math.abs(psychFinal - finalPrice) <= 10) {
        finalPrice = psychFinal;
    }

    const priceDelta = finalPrice - item.selling_price;
    const additionalRevenue = priceDelta * (item.units_sold || 0);

    return {
        item_name: item.item_name,
        category: item.category,
        current_price: item.selling_price,
        recommended_price: finalPrice,
        price_delta: priceDelta,
        estimated_monthly_uplift: parseFloat(additionalRevenue.toFixed(2)),
        label: item.label,
        strategies,
        techniques: {
            rule_based: rule,
            market_benchmark: market,
            dynamic_pricing: dynamic,
            price_elasticity: elasticity,
            psychological_pricing: psych
        }
    };
};

// ═══════════════════════════════════════════════════════════════════════
// Optimize all items
// ═══════════════════════════════════════════════════════════════════════
export const optimizeAllPrices = (classifiedItems, salesRecords, salesMap) => {
    const hourlyMap = buildHourlyData(salesRecords);

    // Enrich items with units_sold for elasticity analysis
    const enrichedItems = classifiedItems.map(item => ({
        ...item,
        units_sold: salesMap[item.item_name] || 0
    }));

    // Compute avg margin and popularity for menu engineering
    const avgMargin = enrichedItems.reduce((s, i) => s + (i.margin_pct || 0), 0) / (enrichedItems.length || 1);
    const avgPop = enrichedItems.reduce((s, i) => s + (i.popularity_score || 0), 0) / (enrichedItems.length || 1);

    return enrichedItems.map(item => {
        const result = optimizePrice(item, hourlyMap[item.item_name] || {}, enrichedItems);

        // Add menu engineering quadrant
        const meq = menuEngineeringQuadrant(item, avgMargin, avgPop);
        result.menu_engineering = meq;

        // AOV impact estimation
        const aovImpact = result.price_delta * (item.units_sold || 0) / Math.max(1, Object.keys(salesMap || {}).length);
        result.aov_impact = parseFloat(aovImpact.toFixed(2));

        return result;
    });
};
