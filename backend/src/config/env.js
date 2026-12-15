const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const configuredFailureThreshold = Number(process.env.FAILURE_THRESHOLD || 3);
const failureThreshold =
  Number.isSafeInteger(configuredFailureThreshold) && configuredFailureThreshold > 0
    ? configuredFailureThreshold
    : 3;

function parseStrictBoolean(value, defaultValue, name) {
  if (value === undefined || value === '') {
    return defaultValue;
  }
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  throw new Error(`${name} must be strictly "true" or "false" (received "${value}")`);
}

const defaultAllowPrivateTargets = nodeEnv === 'development' || nodeEnv === 'test';
const allowPrivateTargets = parseStrictBoolean(
  process.env.ALLOW_PRIVATE_TARGETS,
  defaultAllowPrivateTargets,
  'ALLOW_PRIVATE_TARGETS'
);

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
  allowPrivateTargets,
  failureThreshold,
  checkTtlSeconds: Number(process.env.CHECK_TTL_SECONDS || 2592000),
  workerCron: process.env.WORKER_CRON || '*/10 * * * * *',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 300),
};

if (
  nodeEnv === 'production' &&
  (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32)
) {
  throw new Error('JWT_SECRET must be set to a value of at least 32 bytes in production');
}

module.exports = env;
