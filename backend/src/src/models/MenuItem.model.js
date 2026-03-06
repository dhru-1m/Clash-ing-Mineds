import mongoose from 'mongoose';

const menuItemSchema = new mongoose.Schema({
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', index: true },
    item_name: { type: String, required: true },
    category: { type: String, required: true },
    selling_price: { type: Number, required: true },
    food_cost: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now }
});

menuItemSchema.index({ restaurantId: 1, item_name: 1 });

const MenuItem = mongoose.model('MenuItem', menuItemSchema);
export default MenuItem;
