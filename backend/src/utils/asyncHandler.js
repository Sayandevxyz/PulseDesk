/**
 * Wraps an async Express route handler and forwards errors to Express error middleware.
 *
 * @param {Function} fn Async Express handler (req, res, next)
 * @returns {Function}
 */
function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
