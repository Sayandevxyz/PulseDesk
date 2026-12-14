const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

const env = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pulsedesk',
  jwtSecret:
    process.env.JWT_SECRET ||
    (nodeEnv === 'test'
      ? 'pulsedesk-test-jwt-secret-key-2026'
      : 'pulsedesk-dev-jwt-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  failureThreshold: Number(process.env.FAILURE_THRESHOLD || 3),
  checkTtlSeconds: Number(process.env.CHECK_TTL_SECONDS || 2592000),
  workerCron: process.env.WORKER_CRON || '*/10 * * * * *',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 300),
};

if (nodeEnv === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable must be set in production');
}

module.exports = env;
