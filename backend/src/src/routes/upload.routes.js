import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { uploadCSV } from '../middleware/upload.middleware.js';
import { uploadAndAnalyze } from '../controllers/upload.controller.js';

const router = Router();

router.post(
    '/csv',
    authenticate,
    uploadCSV.fields([
        { name: 'menuFile', maxCount: 1 },
        { name: 'salesFile', maxCount: 1 }
    ]),
    uploadAndAnalyze
);

export default router;
