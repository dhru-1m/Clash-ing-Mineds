export const generateReport = ({
    restaurantId,
    classifiedItems,
    combos,
    priceOptimizations,
    salesMap,
    dateRange
}) => {
    const totalRevenue = classifiedItems.reduce((sum, item) =>
        sum + (item.selling_price * (salesMap[item.item_name] || 0)), 0);

    const totalProfit = classifiedItems.reduce((sum, item) =>
        sum + (item.contribution_margin * (salesMap[item.item_name] || 0)), 0);

    const stars = classifiedItems.filter(i => i.label === 'Star');
    const hiddenGems = classifiedItems.filter(i => i.label === 'Hidden Gem');
    const riskItems = classifiedItems.filter(i => i.label === 'Risk Item');
    const deadWeights = classifiedItems.filter(i => i.label === 'Dead Weight');

    const totalPotentialUplift = priceOptimizations.reduce((sum, p) =>
        sum + (p.estimated_monthly_uplift || 0), 0);

    // Combo summary
    const comboSummary = {
        total_combos_found: combos.length,
        strong_combos: combos.filter(c => c.strength === 'strong').length,
        total_projected_uplift: combos.reduce((sum, c) => sum + (c.stats?.projected_monthly_uplift || 0), 0),
        most_frequent_pair: combos.length > 0
            ? `${combos[0].items?.[0]?.item_name || combos[0].items?.[0]} + ${combos[0].items?.[1]?.item_name || combos[0].items?.[1]}`
            : null
    };

    return {
        restaurantId,
        generatedAt: new Date(),
        dateRange,
        summary: {
            total_revenue: parseFloat(totalRevenue.toFixed(2)),
            total_profit: parseFloat(totalProfit.toFixed(2)),
            avg_margin_pct: totalRevenue > 0
                ? parseFloat((totalProfit / totalRevenue * 100).toFixed(2))
                : 0,
            total_items_analyzed: classifiedItems.length,
            potential_monthly_uplift: parseFloat(totalPotentialUplift.toFixed(2))
        },
        classification: {
            stars,
            hidden_gems: hiddenGems,
            risk_items: riskItems,
            dead_weights: deadWeights
        },
        combos,
        combo_summary: comboSummary,
        price_optimizations: priceOptimizations,
        all_items: classifiedItems
    };
};
