import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
    sku_id: { type: String },
    item_name: { type: String, required: true },
    quantity: { type: Number, required: true, default: 1 },
    size: { type: String, default: 'regular' },
    spice_level: { type: String },
    unit_price: { type: Number, default: 0 },
    line_total: { type: Number, default: 0 },
    modifiers: [{ type: String }]
}, { _id: false });

const upsellInfoSchema = new mongoose.Schema({
    was_offered: { type: Boolean, default: false },
    item_name: { type: String },
    item_price: { type: Number },
    was_accepted: { type: Boolean, default: false }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    orderNumber: { type: Number, unique: true },
    tableNumber: { type: String, default: 'Takeaway' },
    order_id: { type: String, required: true, unique: true },
    session_id: { type: String },
    source: { type: String, default: 'voice' },
    kot_id: { type: String },
    language_detected: { type: String, default: 'english' },
    items: [orderItemSchema],
    subtotal: { type: Number, default: 0 },
    total_value: { type: Number, default: 0 },
    upsell: upsellInfoSchema,
    status: {
        type: String,
        enum: ['pending', 'confirmed', 'preparing', 'done', 'cancelled'],
        default: 'pending'
    },
    confidence_score: { type: Number, default: 1.0 }
}, { timestamps: true });

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1 });

const Order = mongoose.model('Order', orderSchema);
export default Order;
