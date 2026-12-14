const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    intervalSeconds: {
      type: Number,
      required: true,
      default: 60,
      min: 10,
      max: 3600,
    },
    expectedStatus: {
      type: Number,
      required: true,
      default: 200,
      min: 100,
      max: 599,
    },
    timeoutMs: {
      type: Number,
      required: true,
      default: 5000,
      min: 500,
      max: 30000,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    currentStatus: {
      type: String,
      enum: ['unknown', 'up', 'degraded', 'down'],
      default: 'unknown',
    },
    consecutiveFailures: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastResponseTimeMs: {
      type: Number,
      default: null,
    },
    lastStatusCode: {
      type: Number,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

serviceSchema.index({ owner: 1, createdAt: -1 });
serviceSchema.index({ isActive: 1, lastCheckedAt: 1 });

module.exports = mongoose.model('Service', serviceSchema);
