const express = require('express');
const forecastController = require('../controllers/forecastController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', forecastController.getForecast);
router.get('/patterns', forecastController.getDetectedPatterns);

module.exports = router;

