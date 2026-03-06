import ComboRule from '../models/ComboRule.model.js';
import MenuItem from '../models/MenuItem.model.js';
import { randomBytes } from 'crypto';

// ── List all AI-suggested combo rules ────────────────────────────────────────
export const getComboRules = async (req, res) => {
    try {
        const rules = await ComboRule.find().sort({ confidence: -1 }).limit(50);
        res.json({ combo_rules: rules, total: rules.length });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch combo rules' });
    }
};

export const getComboRuleById = async (req, res) => {
    try {
        const rule = await ComboRule.findById(req.params.id);
        if (!rule) return res.status(404).json({ error: 'Combo rule not found' });
        res.json(rule);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch combo rule' });
    }
};

// ── Admin approves a combo → adds it as a MenuItem ───────────────────────────
export const approveCombo = async (req, res) => {
    try {
        const { combo_name, items, combo_price, category } = req.body;
        if (!combo_name || !items || !combo_price) {
            return res.status(400).json({ error: 'combo_name, items, and combo_price are required' });
        }

        const sku_id = `COMBO_${randomBytes(4).toString('hex').toUpperCase()}`;
        const itemNames = items.map(i => i.item_name || i);

        const menuItem = await MenuItem.findOneAndUpdate(
            { item_name: combo_name },
            {
                $set: {
                    item_name: combo_name,
                    category: category || 'Combo',
                    selling_price: combo_price,
                    food_cost: 0,
                    isCombo: true,
                    combo_items: itemNames,
                    uploadedAt: new Date(),
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        // Assign sku_id if new
        if (!menuItem.sku_id) {
            menuItem.sku_id = sku_id;
            await menuItem.save();
        }

        res.json({ success: true, message: `"${combo_name}" added to menu`, menuItem });
    } catch (error) {
        console.error('approveCombo error:', error);
        res.status(500).json({ error: 'Failed to approve combo' });
    }
};

// ── List all approved combos (MenuItem rows with isCombo=true) ────────────────
export const getApprovedCombos = async (req, res) => {
    try {
        const combos = await MenuItem.find({ isCombo: true }).lean();
        res.json(combos);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch approved combos' });
    }
};

// ── Admin revokes a combo → deletes from MenuItem ────────────────────────────
export const revokeCombo = async (req, res) => {
    try {
        const result = await MenuItem.findByIdAndDelete(req.params.id);
        if (!result) return res.status(404).json({ error: 'Combo not found' });
        res.json({ success: true, message: `"${result.item_name}" removed from menu` });
    } catch (error) {
        res.status(500).json({ error: 'Failed to revoke combo' });
    }
};
