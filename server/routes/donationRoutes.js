import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createDonation,
  getFeaturedDonations,
  listDonations,
  getSmartMatchesForNgo,
  getMyDonations,
  getDonationById,
  updateDonation,
  cancelDonation,
  deleteDonation
} from '../controllers/donationController.js';
import {
  protect,
  authorize,
  optionalAuth,
  requireVerified
} from '../middleware/auth.js';
import { uploadDonationImages } from '../middleware/upload.js';
import { validateRequest } from '../middleware/validate.js';
import {
  COMMON_ALLERGENS,
  DONATION_CATEGORIES,
  FOOD_TYPES,
  FOOD_UNITS,
  ROLES,
  STORAGE_CONDITIONS
} from '../constants/domain.js';

const router = Router();

function parseJsonField(value) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function normalizeDonationMultipartBody(req, _res, next) {
  if (!req.body) return next();

  if (typeof req.body.pickupAddress === 'string') {
    req.body.pickupAddress = parseJsonField(req.body.pickupAddress);
  }
  if (typeof req.body.location === 'string') {
    req.body.location = parseJsonField(req.body.location);
  }
  if (typeof req.body.safetyDeclaration === 'string') {
    req.body.safetyDeclaration = parseJsonField(req.body.safetyDeclaration);
  }

  if (!req.body.location && req.body.longitude !== undefined && req.body.latitude !== undefined) {
    req.body.location = {
      type: 'Point',
      coordinates: [Number(req.body.longitude), Number(req.body.latitude)]
    };
  }

  if (!req.body.safetyDeclaration && req.body.donorConfirmed !== undefined) {
    req.body.safetyDeclaration = {
      donorConfirmed: req.body.donorConfirmed === true || req.body.donorConfirmed === 'true'
    };
  }

  if (typeof req.body.allergens === 'string') {
    const parsed = parseJsonField(req.body.allergens);
    req.body.allergens = Array.isArray(parsed)
      ? parsed
      : req.body.allergens
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
  }

  next();
}

const createDonationValidation = [
  body('foodName')
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage('Food name must be between 2 and 150 characters.'),
  body('category')
    .isIn(DONATION_CATEGORIES)
    .withMessage('Invalid food category.'),
  body('foodType')
    .isIn(FOOD_TYPES)
    .withMessage('Food type must be veg, non_veg, or vegan.'),
  body('quantity')
    .isFloat({ min: 1 })
    .withMessage('Quantity must be at least 1.'),
  body('unit')
    .isIn(FOOD_UNITS)
    .withMessage('Invalid quantity unit.'),
  body('estimatedMeals')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Estimated meals must be at least 1.'),
  body('preparationTime')
    .isISO8601()
    .withMessage('Valid preparation time (ISO8601) is required.'),
  body('consumeBefore')
    .isISO8601()
    .withMessage('Valid consume-before deadline (ISO8601) is required.'),
  body('storageCondition')
    .isIn(STORAGE_CONDITIONS)
    .withMessage('Valid storage condition is required.'),
  body('allergens')
    .optional()
    .isArray()
    .withMessage('Allergens must be an array.'),
  body('allergens.*')
    .optional()
    .isIn(COMMON_ALLERGENS)
    .withMessage('Invalid allergen value.'),
  body('safetyDeclaration.donorConfirmed')
    .custom((value) => value === true || value === 'true')
    .withMessage('Donor safety declaration must be confirmed.')
];

const updateDonationValidation = [
  body('foodName').optional().trim().isLength({ min: 2, max: 150 }),
  body('category').optional().isIn(DONATION_CATEGORIES),
  body('foodType').optional().isIn(FOOD_TYPES),
  body('quantity').optional().isFloat({ min: 1 }),
  body('unit').optional().isIn(FOOD_UNITS),
  body('estimatedMeals').optional().isInt({ min: 1 }),
  body('preparationTime').optional().isISO8601(),
  body('consumeBefore').optional().isISO8601(),
  body('storageCondition').optional().isIn(STORAGE_CONDITIONS)
];

router.get('/featured', getFeaturedDonations);
router.get('/matches', protect, authorize(ROLES.NGO), requireVerified, getSmartMatchesForNgo);
router.get('/my', protect, authorize(ROLES.DONOR), getMyDonations);
router.get('/', optionalAuth, listDonations);
router.get(
  '/:id',
  optionalAuth,
  param('id').isMongoId().withMessage('Invalid donation ID.'),
  validateRequest,
  getDonationById
);

router.post(
  '/',
  protect,
  authorize(ROLES.DONOR),
  requireVerified,
  uploadDonationImages,
  normalizeDonationMultipartBody,
  createDonationValidation,
  validateRequest,
  createDonation
);

router.patch(
  '/:id',
  protect,
  authorize(ROLES.DONOR),
  requireVerified,
  param('id').isMongoId().withMessage('Invalid donation ID.'),
  uploadDonationImages,
  normalizeDonationMultipartBody,
  updateDonationValidation,
  validateRequest,
  updateDonation
);

router.patch(
  '/:id/cancel',
  protect,
  authorize(ROLES.DONOR, ROLES.ADMIN),
  param('id').isMongoId().withMessage('Invalid donation ID.'),
  validateRequest,
  cancelDonation
);

router.delete(
  '/:id',
  protect,
  authorize(ROLES.DONOR, ROLES.ADMIN),
  param('id').isMongoId().withMessage('Invalid donation ID.'),
  validateRequest,
  deleteDonation
);

export default router;
