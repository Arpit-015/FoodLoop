import { Router } from 'express';
import { param } from 'express-validator';
import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead
} from '../controllers/notificationController.js';
import { protect } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.get('/', protect, getMyNotifications);
router.patch('/read-all', protect, markAllNotificationsRead);
router.patch(
  '/:id/read',
  protect,
  param('id').isMongoId().withMessage('Invalid notification ID.'),
  validateRequest,
  markNotificationRead
);

export default router;
