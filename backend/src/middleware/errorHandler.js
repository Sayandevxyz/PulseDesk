const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Handles unknown routes by forwarding a 404 AppError.
 */
function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Central Express error-handling middleware returning consistent { success, data, message } JSON.
 */
function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let data = err.details || null;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    const validationErrors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    message = validationErrors[0]?.message || 'Validation failed';
    data = { errors: validationErrors };
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyValue || err.keyPattern || {});
    message =
      duplicateFields.length > 0
        ? `A record with that ${duplicateFields.join(', ')} already exists.`
        : 'Duplicate resource conflict.';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired authentication token.';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON request body.';
  }

  if (statusCode >= 500 && env.nodeEnv !== 'test') {
    console.error('[PulseDesk Error]', err);
  }

  if (statusCode >= 500 && env.nodeEnv === 'production' && !err.isOperational) {
    message = 'Internal server error';
    data = null;
  }

  res.status(statusCode).json({
    success: false,
    data,
    message,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
