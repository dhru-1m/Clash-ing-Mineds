import {
    MARKET_BENCHMARKS,
    RISK_ITEM_INCREASE,
    HIDDEN_GEM_DISCOUNT,
    DEAD_WEIGHT_INCREASE,
    PEAK_SURGE,
    OFF_PEAK_DISCOUNT,
    MARKET_HEADROOM_FACTOR
} from '../config/constants.js';

// Technique 1: Rule-Based Suggestion
const ruleBasedSuggestion = (item) => {
    const { label, selling_price } = item;

    if (label === 'Risk Item') {
        const newPrice = Math.round(selling_price * (1 + RISK_ITEM_INCREASE));
        return {
            technique: 'rule_based',
            new_price: newPrice,
            change_pct: RISK_ITEM_INCREASE * 100,
            reasoning: 'High demand — 8% increase unlikely to reduce orders significantly.'
        };
    }
    if (label === 'Hidden Gem') {
        const newPrice = Math.round(selling_price * (1 - HIDDEN_GEM_DISCOUNT));
        return {
            technique: 'rule_based',
            new_price: newPrice,
            change_pct: -HIDDEN_GEM_DISCOUNT * 100,
            reasoning: 'Slight discount to drive volume on this high-margin item.'
        };
    }
    if (label === 'Dead Weight') {
        const newPrice = Math.round(selling_price * (1 + DEAD_WEIGHT_INCREASE));
        return {
            technique: 'rule_based',
            new_price: newPrice,
            change_pct: DEAD_WEIGHT_INCREASE * 100,
            reasoning: 'Low demand regardless — increase margin or discontinue.'
        };
    }
    return {
        technique: 'rule_based',
        new_price: selling_price,
        change_pct: 0,
        reasoning: 'Optimal pricing. Maintain current.'
    };
};

// Technique 2: Market Benchmarking
const marketBenchmark = (item) => {
    const market = MARKET_BENCHMARKS[item.item_name];
    if (!market) return null;

    const { selling_price } = item;
    const range = market.max - market.min;
    const position = range > 0 ? (selling_price - market.min) / range : 0.5;

    if (position < 0.3) {
        const headroom = market.avg - selling_price;
        return {
            technique: 'market_benchmark',
            market_position: 'bottom_30pct',
            market_avg: market.avg,
            headroom: parseFloat(headroom.toFixed(0)),
            reasoning: `Priced in bottom 30% of market. Can raise by ₹${headroom.toFixed(0)} to reach market average.`
        };
    }
    if (position > 0.7) {
        return {
            technique: 'market_benchmark',
            market_position: 'top_30pct',
            market_avg: market.avg,
            headroom: 0,
            reasoning: 'Premium priced. Justify with quality or consider slight reduction.'
        };
    }
    return {
        technique: 'market_benchmark',
        market_position: 'mid_market',
        market_avg: market.avg,
        headroom: 0,
        reasoning: 'Competitively priced relative to market.'
    };
};

// Technique 3: Dynamic Pricing Windows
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
        peak_hours: peakHours,
        peak_price: peakPrice,
        off_peak_price: offPeakPrice,
        reasoning: `Suggest ₹${peakPrice} during peak hours (${peakHours.join(', ')}:00) and ₹${offPeakPrice} during off-peak to drive traffic.`
    };
};

// Build hourly aggregation from sales records
export const buildHourlyData = (salesRecords) => {
    const hourlyMap = {}; // { itemName: { hour: totalQty } }
    for (const record of salesRecords) {
        const hour = record.hour ?? new Date(record.date).getHours();
        if (!hourlyMap[record.item_name]) hourlyMap[record.item_name] = {};
        hourlyMap[record.item_name][hour] = (hourlyMap[record.item_name][hour] || 0) + record.quantity;
    }
    return hourlyMap;
};

// Combined Price Optimization per item
export const optimizePrice = (item, hourlyData) => {
    const rule = ruleBasedSuggestion(item);
    const market = marketBenchmark(item);
    const dynamic = dynamicPricingWindows(item, hourlyData);

    // Determine final recommended price
    const finalPrice = market?.headroom > 0
        ? Math.round(item.selling_price + market.headroom * MARKET_HEADROOM_FACTOR)
        : rule.new_price;

    const additionalRevenue = (finalPrice - item.selling_price) * (item.units_sold || 0);

    return {
        item_name: item.item_name,
        category: item.category,
        current_price: item.selling_price,
        recommended_price: finalPrice,
        price_delta: finalPrice - item.selling_price,
        estimated_monthly_uplift: parseFloat(additionalRevenue.toFixed(2)),
        techniques: {
            rule_based: rule,
            market_benchmark: market,
            dynamic_pricing: dynamic
        }
    };
};

// Optimize all items
export const optimizeAllPrices = (classifiedItems, salesRecords, salesMap) => {
    const hourlyMap = buildHourlyData(salesRecords);

    return classifiedItems.map(item => {
        const itemWithSales = { ...item, units_sold: salesMap[item.item_name] || 0 };
        return optimizePrice(itemWithSales, hourlyMap[item.item_name] || {});
    });
};
