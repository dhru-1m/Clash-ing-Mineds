import { parseMenuCSV, parseSalesCSV } from './src/services/csvParser.service.js';
import { calculateMargins } from './src/services/marginEngine.service.js';
import { calculatePopularity } from './src/services/popularityEngine.service.js';
import { classifyItems } from './src/services/classificationEngine.service.js';
import { buildBaskets, runApriori, generateCombos } from './src/services/comboEngine.service.js';
import path from 'path';

async function testPipeline() {
    try {
        console.log('Loading CSVs...');
        const menuPath = path.resolve('../data/menu.csv');
        const salesPath = path.resolve('../data/sales.csv');
        
        const menuData = await parseMenuCSV(menuPath);
        const salesData = await parseSalesCSV(salesPath);
        
        console.log(`Parsed ${menuData.length} menu items and ${salesData.length} sales records.`);

        const menuWithMargins = calculateMargins(menuData);
        const { salesMap, popularityScores } = calculatePopularity(salesData, new Date('2023-01-01'), new Date('2025-01-01'));
        const classifiedItems = classifyItems(menuWithMargins, popularityScores);
        
        console.log('Building baskets...');
        const baskets = buildBaskets(salesData);
        console.log(`Generated ${baskets.length} baskets with >1 items (out of ${new Set(salesData.map(r=>r.order_id)).size} total orders).`);
        
        console.log('Running Apriori...');
        const rules = runApriori(baskets);
        console.log(`Apriori found ${rules.length} rules.`);
        
        console.log('Generating combos...');
        const combos = generateCombos(rules, classifiedItems);
        console.log(`Generated ${combos.length} final combos.`);
        
        if (combos.length > 0) {
            console.log('\nTop combo:');
            console.log(JSON.stringify(combos[0], null, 2));
        }

    } catch (err) {
        console.error('Error:', err);
    }
}

testPipeline();
