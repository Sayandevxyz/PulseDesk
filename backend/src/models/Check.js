const mongoose = require('mongoose');
const env = require('../config/env');

const checkSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['up', 'down'],
      required: true,
    },
    responseTimeMs: {
      type: Number,
      required: true,
      min: 0,
    },
    statusCode: {
      type: Number,
      default: null,
    },
    error: {
      type: String,
      default: null,
    },
    checkedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

checkSchema.index({ service: 1, checkedAt: -1 });
checkSchema.index({ owner: 1, checkedAt: -1 });
// Automatically expire historical checks after CHECK_TTL_SECONDS to bound collection size
checkSchema.index({ checkedAt: 1 }, { expireAfterSeconds: env.checkTtlSeconds });

module.exports = mongoose.model('Check', checkSchema);
