const authService = require('../services/authService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    data: result,
    message: 'Account registered successfully.',
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: 'Logged in successfully.',
  });
});

const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    data: { user: req.user },
    message: 'Authenticated user fetched.',
  });
});

module.exports = {
  register,
  login,
  getMe,
};
