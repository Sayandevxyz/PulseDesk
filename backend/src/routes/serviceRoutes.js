const express = require('express');
const serviceController = require('../controllers/serviceController');
const { authenticate } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  serviceIdParamSchema,
  createServiceSchema,
  updateServiceSchema,
  listServicesQuerySchema,
  checksQuerySchema,
} = require('../validators/serviceValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', validate({ query: listServicesQuerySchema }), serviceController.listServices);
router.post('/', validate({ body: createServiceSchema }), serviceController.createService);
router.get('/:id', validate({ params: serviceIdParamSchema }), serviceController.getService);
router.put(
  '/:id',
  validate({ params: serviceIdParamSchema, body: updateServiceSchema }),
  serviceController.updateService
);
router.patch(
  '/:id',
  validate({ params: serviceIdParamSchema, body: updateServiceSchema }),
  serviceController.updateService
);
router.delete('/:id', validate({ params: serviceIdParamSchema }), serviceController.deleteService);
router.post(
  '/:id/check',
  validate({ params: serviceIdParamSchema }),
  serviceController.checkServiceNow
);
router.get(
  '/:id/checks',
  validate({ params: serviceIdParamSchema, query: checksQuerySchema }),
  serviceController.getServiceChecks
);

module.exports = router;
