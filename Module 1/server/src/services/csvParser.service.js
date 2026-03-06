import csv from 'csv-parser';
import fs from 'fs';

/**
 * Parse menu CSV file.
 * Supports two formats:
 *   Format A (spec): item_id, item_name, category, selling_price, food_cost
 *   Format B (existing dataset): name, category, price, cost
 */
export const parseMenuCSV = (filePath) => {
    return new Promise((resolve, reject) => {
        const results = [];
        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (row) => {
                // Normalize column names (trim whitespace from keys)
                const normalized = {};
                for (const [key, value] of Object.entries(row)) {
                    normalized[key.trim().toLowerCase()] = value.trim();
                }

                const item_name = normalized.item_name || normalized.name || '';
                const category = normalized.category || '';
                const selling_price = parseFloat(normalized.selling_price || normalized.price || 0);
                const food_cost = parseFloat(normalized.food_cost || normalized.cost || 0);

                if (item_name && !isNaN(selling_price) && !isNaN(food_cost)) {
                    results.push({
                        item_name,
                        category,
                        selling_price,
                        food_cost
                    });
                }
            })
            .on('end', () => resolve(results))
            .on('error', reject);
    });
};

/**
 * Parse sales CSV file.
 * Supports two formats:
 *   Format A (spec): order_id, item_id, quantity, date, time
 *   Format B (existing dataset): order_id, item_name, quantity, date, hour, day_of_week
 */
export const parseSalesCSV = (filePath) => {
    return new Promise((resolve, reject) => {
        const results = [];
        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (row) => {
                const normalized = {};
                for (const [key, value] of Object.entries(row)) {
                    normalized[key.trim().toLowerCase()] = value.trim();
                }

                const order_id = normalized.order_id || '';
                const item_name = normalized.item_name || normalized.item_id || '';
                const quantity = parseInt(normalized.quantity || '1', 10);

                // Parse date - handle multiple formats
                let date;
                const dateStr = normalized.date || '';
                if (dateStr.includes('-')) {
                    // Try DD-MM-YYYY format
                    const parts = dateStr.split('-');
                    if (parts.length === 3) {
                        if (parts[0].length === 4) {
                            // YYYY-MM-DD
                            date = new Date(dateStr);
                        } else {
                            // DD-MM-YYYY
                            date = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
                        }
                    }
                } else if (dateStr.includes('/')) {
                    // M/D/YYYY format
                    const parts = dateStr.split('/');
                    if (parts.length === 3) {
                        date = new Date(`${parts[2]}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`);
                    }
                }

                if (!date || isNaN(date.getTime())) {
                    date = new Date(dateStr);
                }

                // Parse hour
                let hour = parseInt(normalized.hour || '0', 10);
                if (isNaN(hour) && normalized.time) {
                    const timeParts = normalized.time.split(':');
                    hour = parseInt(timeParts[0] || '0', 10);
                }

                const day_of_week = normalized.day_of_week || '';

                if (order_id && item_name && !isNaN(quantity) && date && !isNaN(date.getTime())) {
                    results.push({
                        order_id,
                        item_name,
                        quantity,
                        date,
                        hour: isNaN(hour) ? 0 : hour,
                        day_of_week
                    });
                }
            })
            .on('end', () => resolve(results))
            .on('error', reject);
    });
};
