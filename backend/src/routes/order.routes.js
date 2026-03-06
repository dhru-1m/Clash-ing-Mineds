import { Router } from 'express';
import {
    createOrder,
    getOrders,
    getOrderById,
    updateOrderStatus,
    getLiveOrders,
    getOrderHistory
} from '../controllers/order.controller.js';

const router = Router();

router.post('/', createOrder);
router.get('/live', getLiveOrders);
router.get('/history', getOrderHistory);
router.get('/', getOrders);
router.get('/:id', getOrderById);
router.patch('/:id/status', updateOrderStatus);

export default router;
