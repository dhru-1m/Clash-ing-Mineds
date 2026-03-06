import { Router } from 'express';
import {
    getComboRules,
    getComboRuleById
} from '../controllers/combo.controller.js';

const router = Router();

router.get('/', getComboRules);
router.get('/:id', getComboRuleById);

export default router;
