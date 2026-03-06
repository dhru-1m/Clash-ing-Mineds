export const calculatePopularity = (salesRecords, dateRangeStart, dateRangeEnd) => {
    // 1. Filter records within date range
    const startDate = new Date(dateRangeStart);
    const endDate = new Date(dateRangeEnd);

    const filtered = salesRecords.filter(r => {
        const d = new Date(r.date);
        return d >= startDate && d <= endDate;
    });

    // 2. Aggregate total units sold per item
    const salesMap = {};
    for (const record of filtered) {
        salesMap[record.item_name] = (salesMap[record.item_name] || 0) + record.quantity;
    }

    // 3. Normalize to 0–100 score using min-max scaling
    const values = Object.values(salesMap);
    if (values.length === 0) {
        return { salesMap: {}, popularityScores: {} };
    }

    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);

    const popularityScores = {};
    for (const [item_name, total] of Object.entries(salesMap)) {
        popularityScores[item_name] = maxVal === minVal
            ? 50
            : parseFloat(((total - minVal) / (maxVal - minVal) * 100).toFixed(2));
    }

    return { salesMap, popularityScores };
};
