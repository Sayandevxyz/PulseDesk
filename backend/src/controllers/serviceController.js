const serviceService = require('../services/serviceService');
const checkService = require('../services/checkService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const listServices = asyncHandler(async (req, res) => {
  const services = await serviceService.listServices(req.user._id, req.query);
  return sendSuccess(res, {
    data: { services },
    message: 'Services retrieved successfully.',
  });
});

const createService = asyncHandler(async (req, res) => {
  const service = await serviceService.createService(req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    data: { service },
    message: 'Service created successfully.',
  });
});

const getService = asyncHandler(async (req, res) => {
  const service = await serviceService.getServiceById(req.params.id, req.user._id);
  return sendSuccess(res, {
    data: { service },
    message: 'Service retrieved successfully.',
  });
});

const updateService = asyncHandler(async (req, res) => {
  const service = await serviceService.updateService(req.params.id, req.user._id, req.body);
  return sendSuccess(res, {
    data: { service },
    message: 'Service updated successfully.',
  });
});

const deleteService = asyncHandler(async (req, res) => {
  const result = await serviceService.deleteService(req.params.id, req.user._id);
  return sendSuccess(res, {
    data: result,
    message: 'Service deleted successfully.',
  });
});

const checkServiceNow = asyncHandler(async (req, res) => {
  const result = await checkService.executeServiceCheck(req.params.id, {
    ownerId: req.user._id,
  });
  return sendSuccess(res, {
    data: result,
    message: 'Health check completed.',
  });
});

const getServiceChecks = asyncHandler(async (req, res) => {
  const result = await serviceService.getServiceChecks(req.params.id, req.user._id, req.query);
  return sendSuccess(res, {
    data: result,
    message: 'Service check history retrieved successfully.',
  });
});

module.exports = {
  listServices,
  createService,
  getService,
  updateService,
  deleteService,
  checkServiceNow,
  getServiceChecks,
};
