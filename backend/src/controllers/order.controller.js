import Order from '../models/Order.model.js';

import Counter from '../models/Counter.model.js';

export const createOrder = async (req, res) => {
    try {
        const {
            order_id, session_id, source, kot_id,
            language_detected, items, subtotal,
            total_value, upsell, status, confidence_score,
            tableNumber
        } = req.body;

        // Get next order number
        const counter = await Counter.findOneAndUpdate(
            { id: 'orderNumber' },
            { $inc: { seq: 1 } },
            { new: true, upsert: true }
        );

        const order = new Order({
            orderNumber: counter.seq,
            tableNumber: tableNumber || 'Takeaway',
            order_id: order_id || `ORD_${Date.now()}`,
            session_id,
            source: source || 'voice',
            kot_id,
            language_detected: language_detected || 'english',
            items: items || [],
            subtotal: subtotal || 0,
            total_value: total_value || 0,
            upsell,
            status: status || 'pending',
            confidence_score: confidence_score || 1.0
        });

        await order.save();

        res.status(201).json({
            success: true,
            orderNumber: order.orderNumber,
            order_id: order.order_id,
            message: `Order #${order.orderNumber} saved successfully`
        });
    } catch (error) {
        console.error('Failed to create order:', error.message);
        res.status(500).json({ error: 'Failed to create order' });
    }
};

export const getLiveOrders = async (req, res) => {
    try {
        const orders = await Order.find({
            status: { $in: ['pending', 'confirmed', 'preparing'] }
        }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch live orders' });
    }
};

export const getOrderHistory = async (req, res) => {
    try {
        const orders = await Order.find({
            status: { $in: ['done', 'cancelled'] }
        }).sort({ createdAt: -1 }).limit(50);
        res.json(orders);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch order history' });
    }
};

export const getOrders = async (req, res) => {
    try {
        const { status, limit = 50 } = req.query;
        const query = {};
        if (status) query.status = status;

        const orders = await Order.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit));

        res.json({
            orders,
            count: orders.length
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch orders' });
    }
};

export const getOrderById = async (req, res) => {
    try {
        const order = await Order.findOne({ order_id: req.params.id });
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }
        res.json(order);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch order' });
    }
};

const validTransitions = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['preparing', 'cancelled'],
    preparing: ['done', 'cancelled'],
    done: [],
    cancelled: []
};

export const updateOrderStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        if (!validTransitions[order.status]?.includes(status)) {
            return res.status(400).json({
                error: `Invalid transition from ${order.status} to ${status}`
            });
        }

        order.status = status;
        await order.save();

        res.json({ success: true, orderNumber: order.orderNumber, newStatus: status });
    } catch (error) {
        console.error('Failed to update status:', error.message);
        res.status(500).json({ error: 'Failed to update order status' });
    }
};
