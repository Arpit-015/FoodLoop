import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  getAvailableDeliveries,
  getMyDeliveries,
  getDeliveryById,
  acceptDeliveryAssignment,
  confirmDonorPickup,
  updateDeliveryStatus,
  uploadProofOfDelivery
} from '../controllers/deliveryController.js';
import { protect, authorize } from '../middleware/auth.js';
import { uploadSingleProofImage } from '../middleware/upload.js';
import { validateRequest } from '../middleware/validate.js';
import { DELIVERY_STATUSES, ROLES } from '../constants/domain.js';

const router = Router();

router.get('/available', protect, authorize(ROLES.VOLUNTEER), getAvailableDeliveries);
router.get(
  '/my',
  protect,
  authorize(ROLES.VOLUNTEER, ROLES.DONOR, ROLES.NGO, ROLES.ADMIN),
  getMyDeliveries
);
router.get(
  '/:id',
  protect,
  param('id').isMongoId().withMessage('Invalid delivery ID.'),
  validateRequest,
  getDeliveryById
);

router.post(
  '/:id/accept',
  protect,
  authorize(ROLES.VOLUNTEER),
  param('id').isMongoId().withMessage('Invalid delivery ID.'),
  validateRequest,
  acceptDeliveryAssignment
);

router.patch(
  '/:id/donor-pickup-confirm',
  protect,
  authorize(ROLES.DONOR),
  param('id').isMongoId().withMessage('Invalid delivery ID.'),
  validateRequest,
  confirmDonorPickup
);

router.patch(
  '/:id/status',
  protect,
  authorize(ROLES.VOLUNTEER),
  param('id').isMongoId().withMessage('Invalid delivery ID.'),
  uploadSingleProofImage,
  body('status')
    .isIn([
      DELIVERY_STATUSES.PICKED_UP,
      DELIVERY_STATUSES.IN_TRANSIT,
      DELIVERY_STATUSES.DELIVERED
    ])
    .withMessage('Status must be picked_up, in_transit, or delivered.'),
  validateRequest,
  updateDeliveryStatus
);

router.post(
  '/:id/proof',
  protect,
  authorize(ROLES.VOLUNTEER),
  param('id').isMongoId().withMessage('Invalid delivery ID.'),
  uploadSingleProofImage,
  validateRequest,
  uploadProofOfDelivery
);

export default router;
