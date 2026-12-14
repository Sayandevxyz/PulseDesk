const dashboardService = require('../services/dashboardService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const getStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getDashboardStats(req.user._id, req.query);
  return sendSuccess(res, {
    data: stats,
    message: 'Dashboard metrics retrieved successfully.',
  });
});

module.exports = {
  getStats,
};
