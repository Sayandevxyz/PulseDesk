const express = require('express');
const incidentController = require('../controllers/incidentController');
const { authenticate } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  addNoteSchema,
  updateIncidentStatusSchema,
  savePostmortemSchema,
} = require('../validators/incidentValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', validate({ query: listIncidentsQuerySchema }), incidentController.listIncidents);
router.get('/:id', validate({ params: incidentIdParamSchema }), incidentController.getIncident);
router.post(
  '/:id/notes',
  validate({ params: incidentIdParamSchema, body: addNoteSchema }),
  incidentController.addNote
);
router.patch(
  '/:id/status',
  validate({ params: incidentIdParamSchema, body: updateIncidentStatusSchema }),
  incidentController.updateStatus
);
router.put(
  '/:id/postmortem',
  validate({ params: incidentIdParamSchema, body: savePostmortemSchema }),
  incidentController.savePostmortem
);

module.exports = router;
