const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { dashboardStatsQuerySchema } = require('../validators/dashboardValidator');

const router = express.Router();

router.use(authenticate);

router.get('/stats', validate({ query: dashboardStatsQuerySchema }), dashboardController.getStats);

module.exports = router;
