import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createReview,
  getUserReviews,
  getDonationReviews
} from '../controllers/reviewController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { ROLES } from '../constants/domain.js';

const router = Router();

router.post(
  '/',
  protect,
  authorize(ROLES.DONOR, ROLES.NGO, ROLES.VOLUNTEER),
  [
    body('donationId').isMongoId().withMessage('Valid donationId is required.'),
    body('revieweeId').isMongoId().withMessage('Valid revieweeId is required.'),
    body('rating')
      .isInt({ min: 1, max: 5 })
      .withMessage('Rating must be an integer between 1 and 5.'),
    body('foodQualityRating')
      .optional({ nullable: true })
      .isInt({ min: 1, max: 5 }),
    body('timelinessRating')
      .optional({ nullable: true })
      .isInt({ min: 1, max: 5 }),
    body('comment').optional().trim().isLength({ max: 1000 })
  ],
  validateRequest,
  createReview
);

router.get(
  '/user/:userId',
  param('userId').isMongoId().withMessage('Invalid userId.'),
  validateRequest,
  getUserReviews
);

router.get(
  '/donation/:donationId',
  param('donationId').isMongoId().withMessage('Invalid donationId.'),
  validateRequest,
  getDonationReviews
);

export default router;
