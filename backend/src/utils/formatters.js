const mongoose = require('mongoose');

/**
 * Formats a duration in milliseconds into a concise human-readable string.
 *
 * @param {number | null | undefined} ms Duration in milliseconds
 * @returns {string}
 */
function formatDuration(ms) {
  if (ms == null || Number.isNaN(ms) || ms < 0) {
    return '0ms';
  }
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${seconds}s`;
}

/**
 * Checks whether a string is a valid MongoDB ObjectId.
 *
 * @param {string} id Candidate identifier
 * @returns {boolean}
 */
function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

module.exports = {
  formatDuration,
  isValidObjectId,
};
