import MenuItem from '../models/MenuItem.model.js';
import SalesRecord from '../models/SalesRecord.model.js';
import AnalysisReport from '../models/AnalysisReport.model.js';
import { parseMenuCSV, parseSalesCSV } from '../services/csvParser.service.js';
import { calculateMargins } from '../services/marginEngine.service.js';
import { calculatePopularity } from '../services/popularityEngine.service.js';
import { classifyItems } from '../services/classificationEngine.service.js';
import { buildBaskets, runApriori, generateCombos } from '../services/comboEngine.service.js';
import { optimizeAllPrices } from '../services/priceOptimizer.service.js';
import { generateReport } from '../services/reportGenerator.service.js';
import fs from 'fs';

export const uploadAndAnalyze = async (req, res) => {
    try {
        const { restaurantId } = req.user;
        const menuFile = req.files?.menuFile?.[0];
        const salesFile = req.files?.salesFile?.[0];

        if (!menuFile || !salesFile) {
            return res.status(400).json({ error: 'Both menuFile and salesFile are required' });
        }

        // 1. Parse CSVs
        const menuData = await parseMenuCSV(menuFile.path);
        const salesData = await parseSalesCSV(salesFile.path);

        if (menuData.length === 0) {
            return res.status(400).json({ error: 'Menu CSV is empty or malformed' });
        }
        if (salesData.length === 0) {
            return res.status(400).json({ error: 'Sales CSV is empty or malformed' });
        }

        // 2. Persist to MongoDB
        // Only delete "raw" menu items — preserve admin-approved combos and price overrides
        await MenuItem.deleteMany({ restaurantId, isCombo: { $ne: true }, is_price_updated: { $ne: true } });
        await SalesRecord.deleteMany({ restaurantId });

        const menuDocs = menuData.map(item => ({ ...item, restaurantId }));
        await MenuItem.insertMany(menuDocs);

        const salesDocs = salesData.map(record => ({ ...record, restaurantId }));
        await SalesRecord.insertMany(salesDocs);

        // 3. Determine date range
        const dates = salesData.map(r => new Date(r.date)).filter(d => !isNaN(d.getTime()));
        const dateRangeStart = req.body.dateRangeStart
            ? new Date(req.body.dateRangeStart)
            : new Date(Math.min(...dates));
        const dateRangeEnd = req.body.dateRangeEnd
            ? new Date(req.body.dateRangeEnd)
            : new Date(Math.max(...dates));

        // 4. Run Analysis Pipeline
        // Step 1: Margins
        const menuWithMargins = calculateMargins(menuData);

        // Step 2: Popularity
        const { salesMap, popularityScores } = calculatePopularity(salesData, dateRangeStart, dateRangeEnd);

        // Step 3: Classification
        const classifiedItems = classifyItems(menuWithMargins, popularityScores);

        // Step 4: Combos (Apriori)
        const baskets = buildBaskets(salesData);
        const rules = runApriori(baskets);
        const combos = generateCombos(rules, classifiedItems);

        // Step 5: Price Optimization
        const priceOptimizations = optimizeAllPrices(classifiedItems, salesData, salesMap);

        // Step 6: Generate Report
        const reportData = generateReport({
            restaurantId,
            classifiedItems,
            combos,
            priceOptimizations,
            salesMap,
            dateRange: { start: dateRangeStart, end: dateRangeEnd }
        });

        const report = await AnalysisReport.create(reportData);

        // Cleanup uploaded files
        try {
            fs.unlinkSync(menuFile.path);
            fs.unlinkSync(salesFile.path);
        } catch (e) { /* ignore cleanup errors */ }

        res.status(201).json({
            reportId: report._id,
            summary: report.summary,
            message: 'Analysis complete'
        });
    } catch (error) {
        console.error('Upload & analyze error:', error);
        res.status(500).json({ error: 'Analysis pipeline failed', details: error.message });
    }
};
