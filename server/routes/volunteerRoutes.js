import { Router } from 'express';
import { body } from 'express-validator';
import {
  getVolunteerDashboard,
  updateVolunteerAvailability,
  getNearbyVolunteers
} from '../controllers/volunteerController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { ROLES, VOLUNTEER_AVAILABILITY } from '../constants/domain.js';

const router = Router();

router.get('/dashboard', protect, authorize(ROLES.VOLUNTEER), getVolunteerDashboard);
router.patch(
  '/availability',
  protect,
  authorize(ROLES.VOLUNTEER),
  body('availabilityStatus')
    .isIn(VOLUNTEER_AVAILABILITY)
    .withMessage('Availability status must be available, busy, or offline.'),
  validateRequest,
  updateVolunteerAvailability
);
router.get(
  '/nearby',
  protect,
  authorize(ROLES.DONOR, ROLES.NGO, ROLES.ADMIN),
  getNearbyVolunteers
);

export default router;
