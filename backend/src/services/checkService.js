const axios = require('axios');
const http = require('node:http');
const https = require('node:https');
const Service = require('../models/Service');
const Check = require('../models/Check');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { assertPublicHostname, createPublicLookup, parseMonitorUrl } = require('../utils/publicUrl');
const { ensureOpenIncident, resolveOpenIncident } = require('./incidentService');

/**
 * Performs an HTTP GET probe against the target service URL and measures latency.
 *
 * @param {object} service Monitored service document
 * @returns {Promise<{ isUp: boolean, statusCode: number | null, responseTimeMs: number, error: string | null, checkedAt: Date }>}
 */
async function probeEndpoint(service) {
  const startNs = process.hrtime.bigint();
  const checkedAt = new Date();

  try {
    parseMonitorUrl(service.url);
    const publicLookup = createPublicLookup();

    // validateStatus: () => true ensures HTTP 4xx/5xx responses are inspected instead of throwing
    const response = await axios.get(service.url, {
      timeout: service.timeoutMs,
      httpAgent: new http.Agent({ lookup: publicLookup }),
      httpsAgent: new https.Agent({ lookup: publicLookup }),
      proxy: false,
      beforeRedirect(options) {
        if (!['http:', 'https:'].includes(options.protocol)) {
          throw new Error('Monitor redirects must use HTTP or HTTPS.');
        }
        assertPublicHostname(options.hostname);
      },
      validateStatus: () => true,
      headers: {
        'User-Agent': 'PulseDesk-Monitor/1.0',
      },
    });

    const elapsedNs = process.hrtime.bigint() - startNs;
    const responseTimeMs = Math.max(1, Math.round(Number(elapsedNs) / 1e6));
    const isUp = response.status === service.expectedStatus;

    return {
      isUp,
      statusCode: response.status,
      responseTimeMs,
      error: isUp ? null : `Expected HTTP ${service.expectedStatus}, received ${response.status}`,
      checkedAt,
    };
  } catch (err) {
    const elapsedNs = process.hrtime.bigint() - startNs;
    const responseTimeMs = Math.max(1, Math.round(Number(elapsedNs) / 1e6));

    return {
      isUp: false,
      statusCode: err.response?.status ?? null,
      responseTimeMs,
      error: err.code ? `${err.code}: ${err.message}` : err.message || 'Network request failed',
      checkedAt,
    };
  }
}

/**
 * Executes a full health check for a service, stores the Check record, updates service
 * status atomically, and triggers incident auto-open (after 3 failures) or auto-resolve.
 *
 * @param {object | string} serviceOrId Service document or service ObjectId
 * @param {{ ownerId?: string }} [options={}] Optional owner check for manual triggers
 * @returns {Promise<{ check: object, service: object, incident: object | null, incidentAction: string | null }>}
 */
async function executeServiceCheck(serviceOrId, options = {}) {
  const service =
    typeof serviceOrId === 'string' || serviceOrId.constructor?.name === 'ObjectId'
      ? await Service.findById(serviceOrId)
      : serviceOrId;

  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  if (options.ownerId && String(service.owner) !== String(options.ownerId)) {
    throw new AppError('Service not found.', 404);
  }

  const probe = await probeEndpoint(service);

  const check = await Check.create({
    service: service._id,
    owner: service.owner,
    status: probe.isUp ? 'up' : 'down',
    responseTimeMs: probe.responseTimeMs,
    statusCode: probe.statusCode,
    error: probe.error,
    checkedAt: probe.checkedAt,
  });

  if (probe.isUp) {
    const updatedService = await Service.findByIdAndUpdate(
      service._id,
      {
        $set: {
          currentStatus: 'up',
          consecutiveFailures: 0,
          lastCheckedAt: probe.checkedAt,
          lastResponseTimeMs: probe.responseTimeMs,
          lastStatusCode: probe.statusCode,
          lastError: null,
        },
      },
      { new: true }
    );

    const { incident, resolved } = await resolveOpenIncident(updatedService, probe);

    return {
      check: check.toJSON(),
      service: updatedService.toJSON(),
      incident: incident ? incident.toJSON() : null,
      incidentAction: resolved ? 'auto_resolved' : null,
    };
  }

  // Atomically increment consecutiveFailures so overlapping checks do not lose counts
  let updatedService = await Service.findOneAndUpdate(
    { _id: service._id },
    {
      $inc: { consecutiveFailures: 1 },
      $set: {
        lastCheckedAt: probe.checkedAt,
        lastResponseTimeMs: probe.responseTimeMs,
        lastStatusCode: probe.statusCode,
        lastError: probe.error,
      },
    },
    { new: true }
  );

  const nextStatus =
    updatedService.consecutiveFailures >= env.failureThreshold ? 'down' : 'degraded';

  // Guard prevents a stale degraded transition from overwriting a concurrent down transition
  const statusFilter =
    nextStatus === 'degraded'
      ? { _id: service._id, consecutiveFailures: { $lt: env.failureThreshold } }
      : { _id: service._id };

  const statusAdjusted = await Service.findOneAndUpdate(
    statusFilter,
    { $set: { currentStatus: nextStatus } },
    { new: true }
  );

  if (statusAdjusted) {
    updatedService = statusAdjusted;
  }

  const { incident, created } = await ensureOpenIncident(updatedService, probe);

  return {
    check: check.toJSON(),
    service: updatedService.toJSON(),
    incident: incident ? incident.toJSON() : null,
    incidentAction: created ? 'auto_opened' : null,
  };
}

module.exports = {
  probeEndpoint,
  executeServiceCheck,
};
