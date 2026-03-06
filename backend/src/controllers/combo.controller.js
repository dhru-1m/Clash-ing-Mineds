import ComboRule from '../models/ComboRule.model.js';

export const getComboRules = async (req, res) => {
    try {
        const rules = await ComboRule.find()
            .sort({ confidence: -1 })
            .limit(50);

        res.json({
            combo_rules: rules,
            total: rules.length
        });
    } catch (error) {
        console.error('Failed to fetch combo rules:', error.message);
        res.status(500).json({ error: 'Failed to fetch combo rules' });
    }
};

export const getComboRuleById = async (req, res) => {
    try {
        const rule = await ComboRule.findById(req.params.id);
        if (!rule) {
            return res.status(404).json({ error: 'Combo rule not found' });
        }
        res.json(rule);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch combo rule' });
    }
};
