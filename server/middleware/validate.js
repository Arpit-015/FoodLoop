import { validationResult } from 'express-validator';
import { AppError } from './errorHandler.js';

export function validateRequest(req, _res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }

  const details = errors.array().map((err) => ({
    field: err.path || err.param || 'unknown',
    message: err.msg
  }));

  return next(new AppError(400, 'Validation failed', 'VALIDATION_ERROR', details));
}
