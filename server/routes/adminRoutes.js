import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  getAdminUsers,
  verifyUserAccount,
  toggleUserActiveStatus,
  getAdminDonations,
  moderateDonation,
  getAdminRequests,
  getAdminDeliveries,
  getAdminReports,
  resolveReport
} from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  REPORT_STATUSES,
  ROLES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';

const router = Router();

router.use(protect, authorize(ROLES.ADMIN));

router.get('/users', getAdminUsers);
router.patch(
  '/users/:id/verify',
  [
    param('id').isMongoId().withMessage('Invalid user ID.'),
    body('verificationStatus')
      .isIn([VERIFICATION_STATUSES.VERIFIED, VERIFICATION_STATUSES.REJECTED])
      .withMessage('verificationStatus must be verified or rejected.')
  ],
  validateRequest,
  verifyUserAccount
);
router.patch(
  '/users/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid user ID.'),
    body('isActive').isBoolean().withMessage('isActive must be a boolean.')
  ],
  validateRequest,
  toggleUserActiveStatus
);

router.get('/donations', getAdminDonations);
router.patch(
  '/donations/:id/moderate',
  [
    param('id').isMongoId().withMessage('Invalid donation ID.'),
    body('action')
      .isIn(['flag', 'unflag', 'cancel'])
      .withMessage('action must be flag, unflag, or cancel.')
  ],
  validateRequest,
  moderateDonation
);

router.get('/requests', getAdminRequests);
router.get('/deliveries', getAdminDeliveries);

router.get('/reports', getAdminReports);
router.patch(
  '/reports/:id',
  [
    param('id').isMongoId().withMessage('Invalid report ID.'),
    body('status').isIn(REPORT_STATUSES).withMessage('Invalid report status.')
  ],
  validateRequest,
  resolveReport
);

export default router;
