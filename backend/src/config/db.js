const mongoose = require('mongoose');
const User = require('../models/User');
const Service = require('../models/Service');
const Check = require('../models/Check');
const Incident = require('../models/Incident');

/**
 * Ensures all critical Mongoose indexes (including partial unique and TTL indexes)
 * are synchronized before handling requests or concurrent operations.
 */
async function ensureIndexes() {
  await Promise.all([User.init(), Service.init(), Check.init(), Incident.init()]);
}

/**
 * Connects to MongoDB and initializes collection indexes.
 *
 * @param {string} uri MongoDB connection URI
 * @returns {Promise<typeof mongoose>}
 */
async function connectDB(uri) {
  const connection = await mongoose.connect(uri);
  await ensureIndexes();
  return connection;
}

/**
 * Closes the active MongoDB connection.
 *
 * @returns {Promise<void>}
 */
async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = {
  connectDB,
  disconnectDB,
  ensureIndexes,
};
