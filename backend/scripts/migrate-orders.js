import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import Order from '../src/models/Order.model.js';
import Counter from '../src/models/Counter.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/petpooja_db';

async function migrate() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected to MongoDB');

        const orders = await Order.find({ orderNumber: { $exists: false } }).sort({ createdAt: 1 });
        console.log(`Found ${orders.length} orders to migrate`);

        let count = 0;
        for (const order of orders) {
            count++;
            order.orderNumber = count;
            order.tableNumber = order.tableNumber || 'Table 1';

            // Map old statuses
            if (order.status === 'sent_to_kitchen') {
                order.status = 'pending';
            } else if (!['pending', 'confirmed', 'preparing', 'done', 'cancelled'].includes(order.status)) {
                order.status = 'pending';
            }

            await order.save();
        }

        // Initialize counter
        await Counter.findOneAndUpdate(
            { id: 'orderNumber' },
            { seq: count },
            { upsert: true, new: true }
        );

        console.log('Migration completed successfully');
        process.exit(0);
    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

migrate();
