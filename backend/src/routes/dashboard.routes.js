import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
    getOverview,
    getQuadrantData,
    getCombos,
    getPricing,
    getCategories,
    getHeatmap,
    approvePricing,
    getApprovedPricing,
    revertPricing
} from '../controllers/dashboard.controller.js';

const router = Router();

router.get('/overview', authenticate, getOverview);
router.get('/quadrant', authenticate, getQuadrantData);
router.get('/combos', authenticate, getCombos);
router.get('/pricing', authenticate, getPricing);
router.get('/categories', authenticate, getCategories);
router.get('/heatmap', authenticate, getHeatmap);

// Pricing approval (admin/owner only)
router.get('/pricing/approved', authenticate, getApprovedPricing);
router.post('/pricing/approve', authenticate, requireRole('owner', 'manager'), approvePricing);
router.delete('/pricing/approved/:id', authenticate, requireRole('owner', 'manager'), revertPricing);

export default router;
