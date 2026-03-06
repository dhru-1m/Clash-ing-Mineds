export const calculateMargins = (menuItems) => {
    return menuItems.map(item => {
        const contribution_margin = item.selling_price - item.food_cost;
        const margin_pct = (contribution_margin / item.selling_price) * 100;
        return {
            ...item,
            contribution_margin: parseFloat(contribution_margin.toFixed(2)),
            margin_pct: parseFloat(margin_pct.toFixed(2))
        };
    });
};
