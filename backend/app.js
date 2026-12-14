const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const env = require('./src/config/env');
const { apiLimiter } = require('./src/middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./src/middleware/errorHandler');
const { sendSuccess } = require('./src/utils/apiResponse');

const authRoutes = require('./src/routes/authRoutes');
const serviceRoutes = require('./src/routes/serviceRoutes');
const incidentRoutes = require('./src/routes/incidentRoutes');
const dashboardRoutes = require('./src/routes/dashboardRoutes');
const demoRoutes = require('./src/routes/demoRoutes');

/**
 * Creates and configures the Express application without starting the HTTP listener.
 *
 * @returns {import('express').Express}
 */
function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    return sendSuccess(res, {
      statusCode: dbReady ? 200 : 503,
      data: {
        status: dbReady ? 'ok' : 'degraded',
        uptimeSeconds: Math.round(process.uptime()),
        database: dbReady ? 'connected' : 'disconnected',
      },
      message: dbReady ? 'PulseDesk API is healthy.' : 'Database connection is not ready.',
    });
  });

  // Expose mock flaky endpoint at both /demo/flaky and /api/demo/flaky for convenience
  app.use('/demo', demoRoutes);
  app.use('/api/demo', demoRoutes);

  app.use('/api/auth', authRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/incidents', incidentRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
