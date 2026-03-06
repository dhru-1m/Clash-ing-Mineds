import { Router } from 'express';
import {
    getComboRules,
    getComboRuleById,
    approveCombo,
    getApprovedCombos,
    revokeCombo
} from '../controllers/combo.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.get('/', getComboRules);
router.get('/approved', getApprovedCombos);
router.get('/:id', getComboRuleById);

// Admin-only approval actions
router.post('/approve', authenticate, requireRole('owner', 'manager'), approveCombo);
router.delete('/approved/:id', authenticate, requireRole('owner', 'manager'), revokeCombo);

export default router;
