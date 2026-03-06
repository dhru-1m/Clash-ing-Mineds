import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import {
    getLatestReport,
    getReportById,
    getReportHistory,
    deleteReport,
    getUpsellRules
} from '../controllers/analysis.controller.js';

const router = Router();

router.get('/latest', authenticate, getLatestReport);
router.get('/history', authenticate, getReportHistory);
router.get('/upsell-rules', authenticate, getUpsellRules);
router.get('/:reportId', authenticate, getReportById);
router.delete('/:reportId', authenticate, deleteReport);

export default router;
