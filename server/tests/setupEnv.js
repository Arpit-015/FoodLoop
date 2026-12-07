import crypto from 'crypto';

process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB = 'true';
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
}
