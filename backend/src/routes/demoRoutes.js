const express = require('express');
const demoController = require('../controllers/demoController');
const validate = require('../middleware/validate');
const { setFlakyModeSchema } = require('../validators/demoValidator');

const router = express.Router();

router.get('/flaky', demoController.flakyEndpoint);
router.get('/flaky/status', demoController.getFlakyStatus);
router.post('/flaky/mode', validate({ body: setFlakyModeSchema }), demoController.setFlakyMode);

module.exports = router;
