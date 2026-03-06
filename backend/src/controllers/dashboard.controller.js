import AnalysisReport from '../models/AnalysisReport.model.js';
import SalesRecord from '../models/SalesRecord.model.js';
import MenuItem from '../models/MenuItem.model.js';

export const getOverview = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const report = await AnalysisReport.findOne({ restaurantId })
            .sort({ generatedAt: -1 })
            .select('summary dateRange generatedAt');

        if (!report) {
            return res.status(404).json({ error: 'No data available' });
        }

        res.json(report);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch overview' });
    }
};

export const getQuadrantData = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const report = await AnalysisReport.findOne({ restaurantId })
            .sort({ generatedAt: -1 })
            .select('all_items');

        if (!report) {
            return res.status(404).json({ error: 'No data available' });
        }

        const data = (report.all_items || []).map(item => ({
            item_name: item.item_name,
            category: item.category,
            margin_pct: item.margin_pct,
            popularity_score: item.popularity_score,
            label: item.label,
            icon: item.icon,
            selling_price: item.selling_price,
            contribution_margin: item.contribution_margin
        }));

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch quadrant data' });
    }
};

export const getCombos = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const report = await AnalysisReport.findOne({ restaurantId })
            .sort({ generatedAt: -1 })
            .select('combos');

        if (!report) {
            return res.status(404).json({ error: 'No data available' });
        }

        res.json(report.combos || []);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch combos' });
    }
};

export const getPricing = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const report = await AnalysisReport.findOne({ restaurantId })
            .sort({ generatedAt: -1 })
            .select('price_optimizations');

        if (!report) {
            return res.status(404).json({ error: 'No data available' });
        }

        res.json(report.price_optimizations || []);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch pricing' });
    }
};

export const getCategories = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const report = await AnalysisReport.findOne({ restaurantId })
            .sort({ generatedAt: -1 })
            .select('all_items');

        if (!report) {
            return res.status(404).json({ error: 'No data available' });
        }

        // Aggregate by category
        const categoryMap = {};
        for (const item of report.all_items || []) {
            const cat = item.category || 'Other';
            if (!categoryMap[cat]) {
                categoryMap[cat] = { category: cat, item_count: 0, total_revenue: 0, total_margin: 0 };
            }
            categoryMap[cat].item_count += 1;
            const unitsSold = item.popularity_score || 0; // Use as proxy
            categoryMap[cat].total_revenue += item.selling_price;
            categoryMap[cat].total_margin += item.contribution_margin;
        }

        res.json(Object.values(categoryMap));
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
};

export const getHeatmap = async (req, res) => {
    try {
        const { restaurantId } = req.user;

        const records = await SalesRecord.find({ restaurantId })
            .select('hour day_of_week quantity');

        // Build heatmap: { day: { hour: totalQty } }
        const heatmap = {};
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

        for (const day of days) {
            heatmap[day] = {};
            for (let h = 0; h < 24; h++) {
                heatmap[day][h] = 0;
            }
        }

        for (const record of records) {
            const day = record.day_of_week || 'Monday';
            const hour = record.hour ?? 0;
            if (heatmap[day]) {
                heatmap[day][hour] = (heatmap[day][hour] || 0) + record.quantity;
            }
        }

        res.json(heatmap);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch heatmap data' });
    }
};

// ── Admin approves a price recommendation → updates MenuItem.selling_price ────
export const approvePricing = async (req, res) => {
    try {
        const { item_name, new_price, label } = req.body;
        if (!item_name || !new_price) {
            return res.status(400).json({ error: 'item_name and new_price are required' });
        }

        // Find and update the menu item
        const existing = await MenuItem.findOne({ item_name: { $regex: new RegExp(`^${item_name}$`, 'i') } });
        if (!existing) {
            return res.status(404).json({ error: `Menu item "${item_name}" not found. Upload CSV first to populate the menu.` });
        }

        const previousPrice = existing.selling_price;
        existing.original_price = existing.original_price ?? previousPrice; // only store first original
        existing.selling_price = Number(new_price);
        existing.is_price_updated = true;
        await existing.save();

        res.json({
            success: true,
            message: `Price for "${item_name}" updated from ₹${previousPrice} → ₹${new_price}`,
            item: existing
        });
    } catch (error) {
        console.error('approvePricing error:', error);
        res.status(500).json({ error: 'Failed to approve pricing' });
    }
};

// ── List items whose price was updated by admin ───────────────────────────────
export const getApprovedPricing = async (req, res) => {
    try {
        const items = await MenuItem.find({ is_price_updated: true }).lean();
        res.json(items);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch approved pricing' });
    }
};

// ── Admin reverts a price back to original ────────────────────────────────────
export const revertPricing = async (req, res) => {
    try {
        const item = await MenuItem.findById(req.params.id);
        if (!item) return res.status(404).json({ error: 'Item not found' });
        if (item.original_price != null) {
            item.selling_price = item.original_price;
            item.original_price = undefined;
            item.is_price_updated = false;
            await item.save();
        }
        res.json({ success: true, message: `Price reverted for "${item.item_name}"`, item });
    } catch (error) {
        res.status(500).json({ error: 'Failed to revert price' });
    }
};
