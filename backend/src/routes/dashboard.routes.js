import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import {
    getOverview,
    getQuadrantData,
    getCombos,
    getPricing,
    getCategories,
    getHeatmap
} from '../controllers/dashboard.controller.js';

const router = Router();

router.get('/overview', authenticate, getOverview);
router.get('/quadrant', authenticate, getQuadrantData);
router.get('/combos', authenticate, getCombos);
router.get('/pricing', authenticate, getPricing);
router.get('/categories', authenticate, getCategories);
router.get('/heatmap', authenticate, getHeatmap);

export default router;
