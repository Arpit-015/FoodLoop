import multer from 'multer';
import path from 'path';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 4
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      return cb(
        new AppError(
          400,
          'Only JPEG, PNG, and WEBP image files are permitted.',
          'INVALID_FILE_TYPE'
        )
      );
    }
    return cb(null, true);
  }
});

export const uploadDonationImages = upload.array('images', 4);
export const uploadSingleProofImage = upload.single('proof');
