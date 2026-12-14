const express = require('express');
const demoController = require('../controllers/demoController');

const router = express.Router();

router.get('/flaky', demoController.flakyEndpoint);
router.get('/flaky/status', demoController.getFlakyStatus);
router.post('/flaky/mode', demoController.setFlakyMode);

module.exports = router;
