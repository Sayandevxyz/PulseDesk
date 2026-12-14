/**
 * Sends a standardized JSON success response.
 *
 * @param {import('express').Response} res Express response object
 * @param {{ statusCode?: number, data?: unknown, message?: string }} options Response options
 */
function sendSuccess(res, { statusCode = 200, data = null, message = 'Success' } = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    message,
  });
}

module.exports = {
  sendSuccess,
};
