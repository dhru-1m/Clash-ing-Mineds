import { Router } from 'express';
import {
    createOrder,
    getOrders,
    getOrderById,
    updateOrderStatus,
    getLiveOrders,
    getOrderHistory
} from '../controllers/order.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.post('/', createOrder);
router.get('/live', getLiveOrders);
router.get('/history', getOrderHistory);
router.get('/', getOrders);
router.get('/:id', getOrderById);
router.patch('/:id/status', authenticate, requireRole('owner', 'manager'), updateOrderStatus);

export default router;

