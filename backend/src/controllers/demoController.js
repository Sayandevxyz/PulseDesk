const { z } = require('zod');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');

const modeSchema = z.object({
  mode: z.enum(['up', 'down', 'flaky']),
});

const demoState = {
  mode: 'down',
  requestCount: 0,
};

/**
 * Simulates an unreliable endpoint for demonstrating PulseDesk's 3-failure incident
 * auto-open and auto-recovery flow on demand.
 */
function flakyEndpoint(req, res) {
  demoState.requestCount += 1;

  let shouldFail;
  if (req.query.fail === 'true') {
    shouldFail = true;
  } else if (req.query.fail === 'false') {
    shouldFail = false;
  } else if (demoState.mode === 'down') {
    shouldFail = true;
  } else if (demoState.mode === 'up') {
    shouldFail = false;
  } else {
    // In 'flaky' mode, 2 of every 3 requests fail to demonstrate intermittent vs sustained failure
    shouldFail = demoState.requestCount % 3 !== 0;
  }

  if (shouldFail) {
    return res.status(503).json({
      success: false,
      data: { mode: demoState.mode, requestCount: demoState.requestCount },
      message: 'Simulated 503 Service Unavailable from /demo/flaky',
    });
  }

  return sendSuccess(res, {
    data: { mode: demoState.mode, requestCount: demoState.requestCount },
    message: 'Demo endpoint is healthy (200 OK).',
  });
}

function getFlakyStatus(_req, res) {
  return sendSuccess(res, {
    data: { ...demoState },
    message: 'Demo endpoint state retrieved.',
  });
}

function setFlakyMode(req, res, next) {
  const parsed = modeSchema.safeParse(req.body);
  if (!parsed.success) {
    return next(new AppError('Mode must be one of: up, down, flaky', 400));
  }
  demoState.mode = parsed.data.mode;
  return sendSuccess(res, {
    data: { ...demoState },
    message: `Demo flaky endpoint mode updated to "${demoState.mode}".`,
  });
}

module.exports = {
  flakyEndpoint,
  getFlakyStatus,
  setFlakyMode,
};
