import AnalysisReport from '../models/AnalysisReport.model.js';

export const getLatestReport = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const report = await AnalysisReport.findOne({ restaurantId })
            .sort({ generatedAt: -1 });

        if (!report) {
            return res.status(404).json({ error: 'No analysis reports found. Upload CSV data first.' });
        }

        res.json(report);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch report' });
    }
};

export const getReportById = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const report = await AnalysisReport.findOne({
            _id: req.params.reportId,
            restaurantId
        });

        if (!report) {
            return res.status(404).json({ error: 'Report not found' });
        }

        res.json(report);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch report' });
    }
};

export const getReportHistory = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const reports = await AnalysisReport.find({ restaurantId })
            .sort({ generatedAt: -1 })
            .select('_id generatedAt summary dateRange');

        res.json(reports);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch report history' });
    }
};

export const deleteReport = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const result = await AnalysisReport.findOneAndDelete({
            _id: req.params.reportId,
            restaurantId
        });

        if (!result) {
            return res.status(404).json({ error: 'Report not found' });
        }

        res.json({ message: 'Report deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete report' });
    }
};

// Module 2 Integration Endpoint
export const getUpsellRules = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const report = await AnalysisReport.findOne({ restaurantId })
            .sort({ generatedAt: -1 });

        if (!report) {
            return res.status(404).json({ error: 'No analysis data available' });
        }

        const hidden_gems = (report.classification?.hidden_gems || []).map(item => ({
            item_name: item.item_name,
            selling_price: item.selling_price,
            category: item.category,
            margin_pct: item.margin_pct
        }));

        const combo_rules = (report.combos || []).map(combo => ({
            antecedent: combo.items?.[0]?.item_name || combo.items?.[0],
            consequent: combo.items?.[1]?.item_name || combo.items?.[1],
            confidence: combo.stats?.confidence || combo.confidence,
            lift: combo.stats?.lift || combo.lift,
            combo_price: combo.pricing?.combo_price || combo.combo_price,
            normal_price: combo.pricing?.normal_price || combo.normal_price,
            saving: combo.pricing?.customer_saving || combo.customer_saving,
            strength: combo.strength
        }));

        res.json({
            hidden_gems,
            combo_rules,
            generated_at: report.generatedAt
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch upsell rules' });
    }
};
