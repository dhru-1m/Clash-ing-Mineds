import mongoose from 'mongoose';

const analysisReportSchema = new mongoose.Schema({
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', index: true },
    generatedAt: { type: Date, default: Date.now },
    dateRange: {
        start: Date,
        end: Date
    },
    summary: {
        total_revenue: Number,
        total_profit: Number,
        avg_margin_pct: Number,
        total_items_analyzed: Number,
        potential_monthly_uplift: Number
    },
    classification: {
        stars: [mongoose.Schema.Types.Mixed],
        hidden_gems: [mongoose.Schema.Types.Mixed],
        risk_items: [mongoose.Schema.Types.Mixed],
        dead_weights: [mongoose.Schema.Types.Mixed]
    },
    combos: [mongoose.Schema.Types.Mixed],
    combo_summary: mongoose.Schema.Types.Mixed,
    price_optimizations: [mongoose.Schema.Types.Mixed],
    all_items: [mongoose.Schema.Types.Mixed]
});

const AnalysisReport = mongoose.model('AnalysisReport', analysisReportSchema);
export default AnalysisReport;
