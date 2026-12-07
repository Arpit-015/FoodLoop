import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PLACEHOLDER_SECRET = 'replace_with_a_long_random_secret_at_least_32_chars';

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret || jwtSecret === PLACEHOLDER_SECRET || jwtSecret.length < 16) {
  throw new Error(
    'JWT_SECRET environment variable must be set (at least 16 characters, non-placeholder). Check server/.env or environment configuration.'
  );
}

const useMemoryDb = process.env.USE_MEMORY_DB === 'true' || nodeEnv === 'test';

if (!useMemoryDb && !process.env.MONGODB_URI) {
  throw new Error(
    'MONGODB_URI must be set unless USE_MEMORY_DB=true or NODE_ENV=test.'
  );
}

export const env = Object.freeze({
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  useMemoryDb,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  uploadProvider: process.env.UPLOAD_PROVIDER || 'local',
  maxFileSizeBytes: (Number(process.env.MAX_FILE_SIZE_MB) || 5) * 1024 * 1024,
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || ''
  },
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 300,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 30
});
