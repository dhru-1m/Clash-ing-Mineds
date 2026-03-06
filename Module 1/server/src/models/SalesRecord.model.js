import mongoose from 'mongoose';

const salesRecordSchema = new mongoose.Schema({
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', index: true },
    order_id: { type: String, required: true },
    item_name: { type: String, required: true },
    quantity: { type: Number, required: true },
    date: { type: Date, required: true },
    hour: { type: Number },
    day_of_week: { type: String }
});

salesRecordSchema.index({ restaurantId: 1, date: -1, item_name: 1 });

const SalesRecord = mongoose.model('SalesRecord', salesRecordSchema);
export default SalesRecord;
