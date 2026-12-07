import { Router } from 'express';
import { body } from 'express-validator';
import { createReport, getMyReports } from '../controllers/reportController.js';
import { protect } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { REPORT_REASONS, REPORT_TARGET_TYPES } from '../constants/domain.js';

const router = Router();

router.post(
  '/',
  protect,
  [
    body('targetType')
      .isIn(REPORT_TARGET_TYPES)
      .withMessage('targetType must be donation, user, or delivery.'),
    body('targetId').isMongoId().withMessage('Valid targetId is required.'),
    body('reason').isIn(REPORT_REASONS).withMessage('Invalid report reason.'),
    body('description')
      .trim()
      .isLength({ min: 10, max: 1500 })
      .withMessage('Description must be between 10 and 1500 characters.'),
    body('severity').optional().isIn(['low', 'medium', 'high', 'critical'])
  ],
  validateRequest,
  createReport
);

router.get('/my', protect, getMyReports);

export default router;
