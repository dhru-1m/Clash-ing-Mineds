import { MARGIN_THRESHOLD, POPULARITY_THRESHOLD } from '../config/constants.js';

export const classifyItems = (menuItemsWithMargins, popularityScores) => {
    return menuItemsWithMargins.map(item => {
        const popScore = popularityScores[item.item_name] ?? 0;
        const highMargin = item.margin_pct > MARGIN_THRESHOLD;
        const highPop = popScore > POPULARITY_THRESHOLD;

        let label, icon, recommendation;

        if (highMargin && highPop) {
            label = 'Star';
            icon = '⭐';
            recommendation = 'Maintain pricing and prominence. Top performer.';
        } else if (highMargin && !highPop) {
            label = 'Hidden Gem';
            icon = '💎';
            recommendation = 'High margin but underordered. Push via upsell, combos, or featured placement.';
        } else if (!highMargin && highPop) {
            label = 'Risk Item';
            icon = '⚠️';
            recommendation = 'Popular but low margin. Review food cost or increase price by 5–10%.';
        } else {
            label = 'Dead Weight';
            icon = '❌';
            recommendation = 'Low margin and low volume. Evaluate removal or complete rework.';
        }

        return {
            ...item,
            popularity_score: popScore,
            label,
            icon,
            recommendation
        };
    });
};
