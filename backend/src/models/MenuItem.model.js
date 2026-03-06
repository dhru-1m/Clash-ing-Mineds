import mongoose from 'mongoose';

const menuItemSchema = new mongoose.Schema({
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', index: true },
    sku_id: { type: String, unique: true, sparse: true },
    item_name: { type: String, required: true },
    category: { type: String, required: true },
    selling_price: { type: Number, required: true },
    food_cost: { type: Number, default: 0 },
    isCombo: { type: Boolean, default: false },
    is_price_updated: { type: Boolean, default: false },
    original_price: { type: Number },              // for price changes: what it was before
    combo_items: [{ type: String }],               // item names in a combo
    uploadedAt: { type: Date, default: Date.now }
});

menuItemSchema.index({ restaurantId: 1, item_name: 1 });

const MenuItem = mongoose.model('MenuItem', menuItemSchema);
export default MenuItem;
