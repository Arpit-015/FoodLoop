import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  getProfile,
  updateProfile,
  updateOrganizationDetails,
  getPublicUserProfile
} from '../controllers/userController.js';
import { protect, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  DONOR_TYPES,
  FOOD_TYPES,
  NGO_TYPES,
  ROLES,
  VEHICLE_TYPES,
  VOLUNTEER_AVAILABILITY
} from '../constants/domain.js';

const router = Router();

const profileUpdateValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters.'),
  body('phone')
    .optional()
    .trim()
    .isLength({ min: 7, max: 20 })
    .withMessage('Phone must be between 7 and 20 characters.'),
  body('location.coordinates')
    .optional()
    .isArray({ min: 2, max: 2 })
    .withMessage('Location coordinates must be [longitude, latitude].'),
  body('donorProfile.donorType')
    .optional()
    .isIn(DONOR_TYPES)
    .withMessage('Invalid donor type.'),
  body('ngoProfile.ngoType')
    .optional()
    .isIn(NGO_TYPES)
    .withMessage('Invalid NGO type.'),
  body('ngoProfile.capacityMealsPerDay')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Capacity must be a positive integer.'),
  body('ngoProfile.preferredFoodTypes')
    .optional()
    .isArray()
    .withMessage('Preferred food types must be an array.'),
  body('ngoProfile.preferredFoodTypes.*')
    .optional()
    .isIn(FOOD_TYPES)
    .withMessage('Invalid food type preference.'),
  body('volunteerProfile.vehicleType')
    .optional()
    .isIn(VEHICLE_TYPES)
    .withMessage('Invalid vehicle type.'),
  body('volunteerProfile.availabilityStatus')
    .optional()
    .isIn(VOLUNTEER_AVAILABILITY)
    .withMessage('Invalid volunteer availability status.')
];

router.get('/profile', protect, getProfile);
router.patch('/profile', protect, profileUpdateValidation, validateRequest, updateProfile);
router.patch(
  '/organization',
  protect,
  authorize(ROLES.DONOR, ROLES.NGO),
  profileUpdateValidation,
  validateRequest,
  updateOrganizationDetails
);
router.get(
  '/:id/public',
  optionalAuth,
  param('id').isMongoId().withMessage('Invalid user ID.'),
  validateRequest,
  getPublicUserProfile
);

export default router;
