import { Router } from 'express';
import { body } from 'express-validator';
import {
  register,
  login,
  getMe,
  changePassword
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validate.js';
import { PUBLIC_REGISTER_ROLES } from '../constants/domain.js';

const router = Router();

const registerValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters.'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .toLowerCase(),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters.')
    .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
    .withMessage('Password must contain at least one letter and one number.'),
  body('role')
    .isIn(PUBLIC_REGISTER_ROLES)
    .withMessage('Role must be donor, ngo, or volunteer.'),
  body('phone')
    .trim()
    .isLength({ min: 7, max: 20 })
    .withMessage('Phone number must be between 7 and 20 characters.'),
  body('location.coordinates')
    .optional()
    .isArray({ min: 2, max: 2 })
    .withMessage('Location coordinates must be [longitude, latitude].')
];

const loginValidation = [
  body('email').trim().isEmail().withMessage('Valid email is required.').toLowerCase(),
  body('password').notEmpty().withMessage('Password is required.')
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required.'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters.')
    .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
    .withMessage('New password must contain at least one letter and one number.')
];

router.post('/register', authLimiter, registerValidation, validateRequest, register);
router.post('/login', authLimiter, loginValidation, validateRequest, login);
router.get('/me', protect, getMe);
router.patch(
  '/change-password',
  protect,
  changePasswordValidation,
  validateRequest,
  changePassword
);

export default router;
