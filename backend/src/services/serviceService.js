const Service = require('../models/Service');
const Check = require('../models/Check');
const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');

/**
 * Escapes special regular expression characters in user-supplied search input.
 *
 * @param {string} value Raw search string
 * @returns {string}
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Lists all monitored services owned by a user with optional status and search filtering.
 *
 * @param {string} ownerId Authenticated user ID
 * @param {{ status?: string, search?: string }} [filters={}] Optional filter parameters
 * @returns {Promise<Array<object>>}
 */
async function listServices(ownerId, filters = {}) {
  const query = { owner: ownerId };

  if (filters.status) {
    query.currentStatus = filters.status;
  }

  if (filters.search) {
    const safePattern = new RegExp(escapeRegex(filters.search), 'i');
    query.$or = [{ name: safePattern }, { url: safePattern }];
  }

  return Service.find(query).sort({ createdAt: -1 }).lean();
}

/**
 * Creates a new monitored service for the authenticated user.
 *
 * @param {string} ownerId Authenticated user ID
 * @param {object} payload Validated service configuration
 * @returns {Promise<object>}
 */
async function createService(ownerId, payload) {
  const service = await Service.create({
    ...payload,
    owner: ownerId,
  });
  return service.toJSON();
}

/**
 * Retrieves a single service owned by the user or throws 404.
 *
 * @param {string} serviceId Service ID
 * @param {string} ownerId Authenticated user ID
 * @returns {Promise<object>}
 */
async function getServiceById(serviceId, ownerId) {
  const service = await Service.findOne({ _id: serviceId, owner: ownerId });
  if (!service) {
    throw new AppError('Service not found.', 404);
  }
  return service;
}

/**
 * Updates configuration fields on a service owned by the user.
 *
 * @param {string} serviceId Service ID
 * @param {string} ownerId Authenticated user ID
 * @param {object} updates Validated fields to update
 * @returns {Promise<object>}
 */
async function updateService(serviceId, ownerId, updates) {
  const service = await Service.findOneAndUpdate(
    { _id: serviceId, owner: ownerId },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  return service.toJSON();
}

/**
 * Deletes a service and cascades deletion of its checks and incidents.
 *
 * @param {string} serviceId Service ID
 * @param {string} ownerId Authenticated user ID
 * @returns {Promise<{ id: string }>}
 */
async function deleteService(serviceId, ownerId) {
  const service = await Service.findOneAndDelete({ _id: serviceId, owner: ownerId });
  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  await Promise.all([
    Check.deleteMany({ service: service._id }),
    Incident.deleteMany({ service: service._id }),
  ]);

  return { id: String(service._id) };
}

/**
 * Retrieves paginated check history, summary metrics, and recent latency points for a service.
 *
 * @param {string} serviceId Service ID
 * @param {string} ownerId Authenticated user ID
 * @param {{ page?: number, limit?: number, status?: string }} [options={}] Pagination and filter options
 * @returns {Promise<object>}
 */
async function getServiceChecks(serviceId, ownerId, { page = 1, limit = 20, status } = {}) {
  const service = await getServiceById(serviceId, ownerId);

  const filter = { service: service._id };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;

  const [items, totalItems, statsAgg, recentSeries] = await Promise.all([
    Check.find(filter).sort({ checkedAt: -1 }).skip(skip).limit(limit).lean(),
    Check.countDocuments(filter),
    Check.aggregate([
      { $match: { service: service._id } },
      {
        $group: {
          _id: null,
          totalChecks: { $sum: 1 },
          upChecks: { $sum: { $cond: [{ $eq: ['$status', 'up'] }, 1, 0] } },
          avgResponseTimeMs: { $avg: '$responseTimeMs' },
        },
      },
    ]),
    Check.find({ service: service._id })
      .sort({ checkedAt: -1 })
      .limit(30)
      .select('status responseTimeMs statusCode checkedAt')
      .lean(),
  ]);

  const summary = statsAgg[0] || { totalChecks: 0, upChecks: 0, avgResponseTimeMs: null };
  const uptimePct =
    summary.totalChecks > 0
      ? Number(((summary.upChecks / summary.totalChecks) * 100).toFixed(2))
      : null;

  return {
    items,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / limit)),
    },
    stats: {
      totalChecks: summary.totalChecks,
      upChecks: summary.upChecks,
      uptimePct,
      avgResponseTimeMs:
        summary.avgResponseTimeMs != null ? Math.round(summary.avgResponseTimeMs) : null,
    },
    recentSeries: recentSeries.reverse(),
  };
}

module.exports = {
  listServices,
  createService,
  getServiceById,
  updateService,
  deleteService,
  getServiceChecks,
};
