import { Router } from 'express';
import {
    proxyVoiceParse,
    proxyVoiceOrder,
    proxyAcceptUpsell
} from '../controllers/voice.controller.js';

const router = Router();

// All voice routes proxy to FastAPI Module 2 (port 8002)
router.post('/parse', proxyVoiceParse);
router.post('/order', proxyVoiceOrder);
router.post('/accept-upsell', proxyAcceptUpsell);

export default router;
