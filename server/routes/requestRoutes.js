import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createDonationRequest,
  getMyRequests,
  getIncomingRequests,
  respondToRequest,
  cancelMyRequest,
  confirmNgoReceipt
} from '../controllers/requestController.js';
import { protect, authorize, requireVerified } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { ROLES } from '../constants/domain.js';

const router = Router();

router.post(
  '/',
  protect,
  authorize(ROLES.NGO),
  requireVerified,
  [
    body('donationId').isMongoId().withMessage('Valid donationId is required.'),
    body('requestedQuantity')
      .isFloat({ min: 1 })
      .withMessage('Requested quantity must be at least 1.'),
    body('beneficiaryCount')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Beneficiary count must be at least 1.'),
    body('needsVolunteerDelivery')
      .optional()
      .isBoolean()
      .withMessage('needsVolunteerDelivery must be a boolean.')
  ],
  validateRequest,
  createDonationRequest
);

router.get('/my', protect, authorize(ROLES.NGO), getMyRequests);
router.get('/incoming', protect, authorize(ROLES.DONOR), getIncomingRequests);

router.patch(
  '/:id/respond',
  protect,
  authorize(ROLES.DONOR),
  requireVerified,
  [
    param('id').isMongoId().withMessage('Invalid request ID.'),
    body('action')
      .isIn(['approve', 'reject'])
      .withMessage('Action must be approve or reject.'),
    body('approvedQuantity')
      .optional()
      .isFloat({ min: 1 })
      .withMessage('Approved quantity must be at least 1.')
  ],
  validateRequest,
  respondToRequest
);

router.patch(
  '/:id/cancel',
  protect,
  authorize(ROLES.NGO),
  param('id').isMongoId().withMessage('Invalid request ID.'),
  validateRequest,
  cancelMyRequest
);

router.patch(
  '/:id/confirm-receipt',
  protect,
  authorize(ROLES.NGO),
  param('id').isMongoId().withMessage('Invalid request ID.'),
  validateRequest,
  confirmNgoReceipt
);

export default router;
