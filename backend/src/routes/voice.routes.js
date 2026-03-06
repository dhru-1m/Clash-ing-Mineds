import { Router } from 'express';
import {
    proxyVoiceParse,
    proxyVoiceOrder,
    proxyAcceptUpsell,
    getMenuFromDB,
    proxyAnalyticsSummary
} from '../controllers/voice.controller.js';

const router = Router();

router.post('/parse', proxyVoiceParse);
router.post('/order', proxyVoiceOrder);
router.post('/accept-upsell', proxyAcceptUpsell);

// Menu served from MongoDB (live prices + approved combos)
router.get('/menu', getMenuFromDB);
router.get('/analytics/summary', proxyAnalyticsSummary);

export default router;
