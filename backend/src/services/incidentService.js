const Incident = require('../models/Incident');
const Service = require('../models/Service');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { formatDuration } = require('../utils/formatters');

/**
 * Determines incident severity from the service failure context.
 *
 * @param {{ statusCode: number | null, error: string | null }} checkResult Check outcome
 * @returns {'low' | 'medium' | 'high' | 'critical'}
 */
function deriveSeverity(checkResult) {
  if (!checkResult.statusCode || checkResult.statusCode >= 500) {
    return 'critical';
  }
  if (checkResult.statusCode >= 400) {
    return 'high';
  }
  return 'medium';
}

/**
 * Ensures an open incident exists for a service that has crossed the failure threshold.
 * Uses MongoDB's partial unique index { service: 1 } (status: 'open') plus duplicate-key
 * handling so concurrent worker ticks or manual checks cannot create duplicate open incidents.
 *
 * @param {object} service Service document with updated consecutiveFailures
 * @param {{ statusCode: number | null, error: string | null, checkedAt: Date }} checkResult Latest failed check
 * @returns {Promise<{ incident: object | null, created: boolean }>}
 */
async function ensureOpenIncident(service, checkResult) {
  if (service.consecutiveFailures < env.failureThreshold) {
    return { incident: null, created: false };
  }

  const existing = await Incident.findOne({ service: service._id, status: 'open' });
  if (existing) {
    return { incident: existing, created: false };
  }

  const reason =
    checkResult.error || `HTTP ${checkResult.statusCode} (expected ${service.expectedStatus})`;

  try {
    const created = await Incident.create({
      service: service._id,
      owner: service.owner,
      title: `${service.name} unreachable`,
      status: 'open',
      severity: deriveSeverity(checkResult),
      startedAt: checkResult.checkedAt,
      timeline: [
        {
          type: 'auto_opened',
          message: `Incident auto-opened after ${service.consecutiveFailures} consecutive failed checks. Last failure: ${reason}.`,
          createdAt: checkResult.checkedAt,
        },
      ],
    });

    return { incident: created, created: true };
  } catch (err) {
    // E11000 happens when two checks cross threshold concurrently; return the winner's incident
    if (err.code === 11000) {
      const concurrentExisting = await Incident.findOne({
        service: service._id,
        status: 'open',
      });
      return { incident: concurrentExisting, created: false };
    }
    throw err;
  }
}

/**
 * Atomically resolves any active open incident for a recovered service and computes downtime.
 *
 * @param {object} service Service document
 * @param {{ statusCode: number | null, checkedAt: Date }} checkResult Successful check result
 * @returns {Promise<{ incident: object | null, resolved: boolean }>}
 */
async function resolveOpenIncident(service, checkResult) {
  const openIncident = await Incident.findOne({ service: service._id, status: 'open' });
  if (!openIncident) {
    return { incident: null, resolved: false };
  }

  const resolvedAt = checkResult.checkedAt || new Date();
  const durationMs = Math.max(0, resolvedAt.getTime() - openIncident.startedAt.getTime());

  // Match status: 'open' atomically so concurrent recoveries do not append duplicate timeline events
  const resolvedIncident = await Incident.findOneAndUpdate(
    { _id: openIncident._id, status: 'open' },
    {
      $set: {
        status: 'resolved',
        resolvedAt,
        durationMs,
      },
      $push: {
        timeline: {
          type: 'auto_resolved',
          message: `Service recovered (HTTP ${checkResult.statusCode ?? 'OK'}). Auto-resolved after ${formatDuration(durationMs)}.`,
          createdAt: resolvedAt,
        },
      },
    },
    { new: true }
  );

  if (!resolvedIncident) {
    const alreadyResolved = await Incident.findById(openIncident._id);
    return { incident: alreadyResolved, resolved: false };
  }

  return { incident: resolvedIncident, resolved: true };
}

/**
 * Lists incidents owned by the authenticated user with optional filtering and pagination.
 *
 * @param {string} ownerId Authenticated user ID
 * @param {{ status?: string, severity?: string, serviceId?: string, page?: number, limit?: number }} [filters={}]
 * @returns {Promise<{ items: Array<object>, pagination: object }>}
 */
async function listIncidents(ownerId, { status, severity, serviceId, page = 1, limit = 20 } = {}) {
  const query = { owner: ownerId };
  if (status) {
    query.status = status;
  }
  if (severity) {
    query.severity = severity;
  }
  if (serviceId) {
    query.service = serviceId;
  }

  const skip = (page - 1) * limit;

  const [items, totalItems] = await Promise.all([
    Incident.find(query)
      .populate('service', 'name url currentStatus')
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Incident.countDocuments(query),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / limit)),
    },
  };
}

/**
 * Retrieves detailed incident data including populated service and timeline authors.
 *
 * @param {string} incidentId Incident ID
 * @param {string} ownerId Authenticated user ID
 * @returns {Promise<object>}
 */
async function getIncidentById(incidentId, ownerId) {
  const incident = await Incident.findOne({ _id: incidentId, owner: ownerId })
    .populate('service', 'name url currentStatus expectedStatus intervalSeconds')
    .populate('timeline.createdBy', 'name email');

  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  return incident;
}

/**
 * Appends an investigation note to an incident's chronological timeline.
 *
 * @param {string} incidentId Incident ID
 * @param {string} ownerId Authenticated user ID
 * @param {string} userId Author user ID
 * @param {string} message Timeline note text
 * @returns {Promise<object>}
 */
async function addTimelineNote(incidentId, ownerId, userId, message) {
  const incident = await Incident.findOneAndUpdate(
    { _id: incidentId, owner: ownerId },
    {
      $push: {
        timeline: {
          type: 'note',
          message,
          createdBy: userId,
          createdAt: new Date(),
        },
      },
    },
    { new: true }
  )
    .populate('service', 'name url currentStatus expectedStatus intervalSeconds')
    .populate('timeline.createdBy', 'name email');

  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  return incident;
}

/**
 * Manually updates an incident's status (open/resolved) and optional severity.
 *
 * @param {string} incidentId Incident ID
 * @param {string} ownerId Authenticated user ID
 * @param {string} userId Acting user ID
 * @param {{ status: 'open' | 'resolved', severity?: string, note?: string }} updates
 * @returns {Promise<object>}
 */
async function updateIncidentStatus(incidentId, ownerId, userId, { status, severity, note }) {
  const incident = await Incident.findOne({ _id: incidentId, owner: ownerId });
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const now = new Date();
  const previousStatus = incident.status;

  if (status === 'open' && previousStatus === 'resolved') {
    const conflictingOpen = await Incident.findOne({
      service: incident.service,
      status: 'open',
      _id: { $ne: incident._id },
    });
    if (conflictingOpen) {
      throw new AppError('This service already has another active open incident.', 409);
    }
    incident.resolvedAt = null;
    incident.durationMs = null;
  }

  if (status === 'resolved' && previousStatus === 'open') {
    incident.resolvedAt = now;
    incident.durationMs = Math.max(0, now.getTime() - incident.startedAt.getTime());
  }

  incident.status = status;
  if (severity) {
    incident.severity = severity;
  }

  const statusChangeMsg =
    previousStatus !== status
      ? `Status manually changed from ${previousStatus} to ${status}${note ? `: ${note}` : '.'}`
      : `Incident updated (${severity ? `severity: ${severity}` : 'status unchanged'})${note ? `: ${note}` : '.'}`;

  incident.timeline.push({
    type: 'status_change',
    message: statusChangeMsg,
    createdBy: userId,
    createdAt: now,
  });

  await incident.save();

  // Keep service currentStatus aligned when resolving manually
  if (status === 'resolved' && previousStatus === 'open') {
    await Service.findByIdAndUpdate(incident.service, {
      $set: { consecutiveFailures: 0 },
    });
  }

  return getIncidentById(incident._id, ownerId);
}

/**
 * Saves or updates the structured postmortem on an incident.
 *
 * @param {string} incidentId Incident ID
 * @param {string} ownerId Authenticated user ID
 * @param {string} userId Acting user ID
 * @param {{ rootCause: string, impact: string, resolution: string, prevention: string }} payload
 * @returns {Promise<object>}
 */
async function savePostmortem(incidentId, ownerId, userId, payload) {
  const now = new Date();

  const incident = await Incident.findOneAndUpdate(
    { _id: incidentId, owner: ownerId },
    {
      $set: {
        postmortem: {
          rootCause: payload.rootCause,
          impact: payload.impact || '',
          resolution: payload.resolution,
          prevention: payload.prevention || '',
          updatedAt: now,
        },
      },
      $push: {
        timeline: {
          type: 'postmortem_updated',
          message: 'Postmortem report saved.',
          createdBy: userId,
          createdAt: now,
        },
      },
    },
    { new: true }
  )
    .populate('service', 'name url currentStatus expectedStatus intervalSeconds')
    .populate('timeline.createdBy', 'name email');

  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  return incident;
}

module.exports = {
  ensureOpenIncident,
  resolveOpenIncident,
  listIncidents,
  getIncidentById,
  addTimelineNote,
  updateIncidentStatus,
  savePostmortem,
};
