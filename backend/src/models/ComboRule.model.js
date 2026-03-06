import mongoose from 'mongoose';

const comboRuleSchema = new mongoose.Schema({
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', index: true },
    antecedent: { type: String, required: true },
    consequent: { type: String, required: true },
    confidence: { type: Number, default: 0 },
    lift: { type: Number, default: 0 },
    support: { type: Number, default: 0 },
    combo_price: { type: Number },
    normal_price: { type: Number },
    saving: { type: Number },
    strength: { type: String },
    createdAt: { type: Date, default: Date.now }
});

comboRuleSchema.index({ restaurantId: 1, antecedent: 1, consequent: 1 });

const ComboRule = mongoose.model('ComboRule', comboRuleSchema);
export default ComboRule;
