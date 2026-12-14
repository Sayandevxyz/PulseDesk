const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Generates a signed JWT for an authenticated user.
 *
 * @param {string} userId MongoDB user ID
 * @returns {string} Signed JWT token
 */
function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

/**
 * Registers a new user account, hashes password via User pre-save hook, and issues a JWT.
 *
 * @param {{ name: string, email: string, password: string }} input Registration payload
 * @returns {Promise<{ user: object, token: string }>}
 */
async function registerUser({ name, email, password }) {
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const user = await User.create({ name, email, password });
  const token = signToken(user._id);

  return {
    user: user.toJSON(),
    token,
  };
}

/**
 * Authenticates an existing user by email and password and issues a JWT.
 *
 * @param {{ email: string, password: string }} input Login credentials
 * @returns {Promise<{ user: object, token: string }>}
 */
async function loginUser({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user._id);
  return {
    user: user.toJSON(),
    token,
  };
}

module.exports = {
  signToken,
  registerUser,
  loginUser,
};
