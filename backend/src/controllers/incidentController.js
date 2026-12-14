const incidentService = require('../services/incidentService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const listIncidents = asyncHandler(async (req, res) => {
  const result = await incidentService.listIncidents(req.user._id, req.query);
  return sendSuccess(res, {
    data: result,
    message: 'Incidents retrieved successfully.',
  });
});

const getIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.getIncidentById(req.params.id, req.user._id);
  return sendSuccess(res, {
    data: { incident },
    message: 'Incident retrieved successfully.',
  });
});

const addNote = asyncHandler(async (req, res) => {
  const incident = await incidentService.addTimelineNote(
    req.params.id,
    req.user._id,
    req.user._id,
    req.body.message
  );
  return sendSuccess(res, {
    statusCode: 201,
    data: { incident },
    message: 'Timeline note added.',
  });
});

const updateStatus = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncidentStatus(
    req.params.id,
    req.user._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    data: { incident },
    message: 'Incident status updated.',
  });
});

const savePostmortem = asyncHandler(async (req, res) => {
  const incident = await incidentService.savePostmortem(
    req.params.id,
    req.user._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    data: { incident },
    message: 'Postmortem saved successfully.',
  });
});

module.exports = {
  listIncidents,
  getIncident,
  addNote,
  updateStatus,
  savePostmortem,
};
