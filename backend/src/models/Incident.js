const mongoose = require('mongoose');

const timelineEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['auto_opened', 'note', 'status_change', 'auto_resolved', 'postmortem_updated'],
      default: 'note',
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { _id: true }
);

const postmortemSchema = new mongoose.Schema(
  {
    rootCause: {
      type: String,
      default: '',
      trim: true,
      maxlength: 4000,
    },
    impact: {
      type: String,
      default: '',
      trim: true,
      maxlength: 4000,
    },
    resolution: {
      type: String,
      default: '',
      trim: true,
      maxlength: 4000,
    },
    prevention: {
      type: String,
      default: '',
      trim: true,
      maxlength: 4000,
    },
    updatedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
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
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: ['open', 'resolved'],
      default: 'open',
      required: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'high',
      required: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    durationMs: {
      type: Number,
      default: null,
      min: 0,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    postmortem: {
      type: postmortemSchema,
      default: () => ({}),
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

// Guarantees at most one active open incident per service at the database level
incidentSchema.index(
  { service: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'open' },
  }
);
incidentSchema.index({ owner: 1, status: 1, startedAt: -1 });
incidentSchema.index({ service: 1, startedAt: -1 });

module.exports = mongoose.model('Incident', incidentSchema);
