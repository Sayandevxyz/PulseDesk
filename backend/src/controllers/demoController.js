const demoService = require('../services/demoService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const flakyEndpoint = asyncHandler(async (req, res) => {
  const result = demoService.executeFlakyCheck(req.query.fail);
  if (result.shouldFail) {
    return res.status(503).json({
      success: false,
      data: result.data,
      message: 'Simulated 503 Service Unavailable from /demo/flaky',
    });
  }

  return sendSuccess(res, {
    data: result.data,
    message: 'Demo endpoint is healthy (200 OK).',
  });
});

const getFlakyStatus = asyncHandler(async (_req, res) => {
  return sendSuccess(res, {
    data: demoService.getFlakyStatus(),
    message: 'Demo endpoint state retrieved.',
  });
});

const setFlakyMode = asyncHandler(async (req, res) => {
  const state = demoService.setFlakyMode(req.body.mode);
  return sendSuccess(res, {
    data: state,
    message: `Demo flaky endpoint mode updated to "${state.mode}".`,
  });
});

module.exports = {
  flakyEndpoint,
  getFlakyStatus,
  setFlakyMode,
};
