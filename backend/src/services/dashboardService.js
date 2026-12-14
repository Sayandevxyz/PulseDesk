const mongoose = require('mongoose');
const Service = require('../models/Service');
const Check = require('../models/Check');
const Incident = require('../models/Incident');

const WINDOW_DURATION_MS = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

/**
 * Computes aggregated dashboard KPIs, uptime/response trends, per-service breakdown,
 * MTTR, and active open incidents for an authenticated user.
 *
 * @param {string} ownerId Authenticated user ID
 * @param {{ window?: '24h' | '7d' | '30d' }} [options={}] Aggregation time window
 * @returns {Promise<object>}
 */
async function getDashboardStats(ownerId, { window = '24h' } = {}) {
  const ownerObjectId = new mongoose.Types.ObjectId(String(ownerId));
  const durationMs = WINDOW_DURATION_MS[window] || WINDOW_DURATION_MS['24h'];
  const windowStart = new Date(Date.now() - durationMs);
  const dateFormat = window === '24h' ? '%Y-%m-%d %H:00' : '%Y-%m-%d';

  const [
    services,
    overallChecksAgg,
    trendAgg,
    serviceBreakdownAgg,
    openIncidentsCount,
    resolvedAgg,
    openIncidents,
  ] = await Promise.all([
    Service.find({ owner: ownerObjectId }).sort({ createdAt: -1 }).lean(),
    Check.aggregate([
      { $match: { owner: ownerObjectId, checkedAt: { $gte: windowStart } } },
      {
        $group: {
          _id: null,
          totalChecks: { $sum: 1 },
          upChecks: { $sum: { $cond: [{ $eq: ['$status', 'up'] }, 1, 0] } },
          avgResponseTimeMs: { $avg: '$responseTimeMs' },
        },
      },
    ]),
    Check.aggregate([
      { $match: { owner: ownerObjectId, checkedAt: { $gte: windowStart } } },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: '$checkedAt' } },
          totalChecks: { $sum: 1 },
          upChecks: { $sum: { $cond: [{ $eq: ['$status', 'up'] }, 1, 0] } },
          avgResponseTimeMs: { $avg: '$responseTimeMs' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Check.aggregate([
      { $match: { owner: ownerObjectId, checkedAt: { $gte: windowStart } } },
      {
        $group: {
          _id: '$service',
          totalChecks: { $sum: 1 },
          upChecks: { $sum: { $cond: [{ $eq: ['$status', 'up'] }, 1, 0] } },
          avgResponseTimeMs: { $avg: '$responseTimeMs' },
        },
      },
    ]),
    Incident.countDocuments({ owner: ownerObjectId, status: 'open' }),
    Incident.aggregate([
      {
        $match: {
          owner: ownerObjectId,
          status: 'resolved',
          durationMs: { $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          resolvedCount: { $sum: 1 },
          avgDurationMs: { $avg: '$durationMs' },
        },
      },
    ]),
    Incident.find({ owner: ownerObjectId, status: 'open' })
      .populate('service', 'name url currentStatus')
      .sort({ startedAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const statusCounts = {
    totalServices: services.length,
    upServices: 0,
    degradedServices: 0,
    downServices: 0,
    unknownServices: 0,
    pausedServices: 0,
  };

  for (const svc of services) {
    if (!svc.isActive) {
      statusCounts.pausedServices += 1;
    }
    if (svc.currentStatus === 'up') statusCounts.upServices += 1;
    else if (svc.currentStatus === 'degraded') statusCounts.degradedServices += 1;
    else if (svc.currentStatus === 'down') statusCounts.downServices += 1;
    else statusCounts.unknownServices += 1;
  }

  const checkSummary = overallChecksAgg[0] || {
    totalChecks: 0,
    upChecks: 0,
    avgResponseTimeMs: null,
  };

  const overallUptimePct =
    checkSummary.totalChecks > 0
      ? Number(((checkSummary.upChecks / checkSummary.totalChecks) * 100).toFixed(2))
      : null;

  const avgResponseTimeMs =
    checkSummary.avgResponseTimeMs != null ? Math.round(checkSummary.avgResponseTimeMs) : null;

  const resolvedSummary = resolvedAgg[0] || { resolvedCount: 0, avgDurationMs: null };
  const mttrMs =
    resolvedSummary.avgDurationMs != null ? Math.round(resolvedSummary.avgDurationMs) : null;

  const uptimeTrend = trendAgg.map((bucket) => ({
    bucket: bucket._id,
    label: window === '24h' ? bucket._id.slice(11) : bucket._id.slice(5),
    uptimePct: Number(((bucket.upChecks / bucket.totalChecks) * 100).toFixed(2)),
    avgResponseTimeMs: Math.round(bucket.avgResponseTimeMs),
    totalChecks: bucket.totalChecks,
    downChecks: bucket.totalChecks - bucket.upChecks,
  }));

  const serviceAggMap = new Map(serviceBreakdownAgg.map((row) => [String(row._id), row]));

  const serviceBreakdown = services.map((svc) => {
    const row = serviceAggMap.get(String(svc._id));
    return {
      serviceId: String(svc._id),
      name: svc.name,
      url: svc.url,
      currentStatus: svc.currentStatus,
      isActive: svc.isActive,
      consecutiveFailures: svc.consecutiveFailures,
      totalChecks: row ? row.totalChecks : 0,
      uptimePct:
        row && row.totalChecks > 0
          ? Number(((row.upChecks / row.totalChecks) * 100).toFixed(2))
          : null,
      avgResponseTimeMs:
        row && row.avgResponseTimeMs != null ? Math.round(row.avgResponseTimeMs) : null,
    };
  });

  return {
    window,
    summary: {
      ...statusCounts,
      totalChecks: checkSummary.totalChecks,
      overallUptimePct,
      avgResponseTimeMs,
      openIncidentsCount,
      resolvedIncidentsCount: resolvedSummary.resolvedCount,
      mttrMs,
    },
    uptimeTrend,
    serviceBreakdown,
    openIncidents,
  };
}

module.exports = {
  getDashboardStats,
};
