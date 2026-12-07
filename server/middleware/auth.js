import User from '../models/User.js';
import { VERIFICATION_STATUSES } from '../constants/domain.js';
import { verifyAuthToken } from '../utils/jwt.js';
import { AppError, asyncHandler } from './errorHandler.js';

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice(7).trim() || null;
}

export const protect = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw new AppError(401, 'Authentication required. Please log in.', 'UNAUTHORIZED');
  }

  const decoded = verifyAuthToken(token);
  const user = await User.findById(decoded.sub);

  if (!user) {
    throw new AppError(401, 'User account no longer exists.', 'UNAUTHORIZED');
  }
  if (!user.isActive) {
    throw new AppError(403, 'Account is suspended. Contact an administrator.', 'ACCOUNT_SUSPENDED');
  }

  req.user = user;
  next();
});

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub);
    req.user = user && user.isActive ? user : null;
  } catch {
    req.user = null;
  }

  return next();
});

export function authorize(...allowedRoles) {
  return function checkRole(req, _res, next) {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

export function requireVerified(req, _res, next) {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
  }
  if (req.user.verificationStatus !== VERIFICATION_STATUSES.VERIFIED) {
    return next(
      new AppError(
        403,
        'Your account is awaiting admin verification or was not approved. Verified status is required for this action.',
        'VERIFICATION_REQUIRED'
      )
    );
  }
  return next();
}
