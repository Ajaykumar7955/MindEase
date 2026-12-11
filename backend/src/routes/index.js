const express = require('express');
const authRoutes = require('./authRoutes');
const wellnessRoutes = require('./wellnessRoutes');
const forecastRoutes = require('./forecastRoutes');
const academicRoutes = require('./academicRoutes');
const digitalTwinRoutes = require('./digitalTwinRoutes');
const challengeRoutes = require('./challengeRoutes');
const privacyRoutes = require('./privacyRoutes');
const { validateRequiredEnv } = require('../config/env');

const router = express.Router();

router.get('/health', (_req, res) => {
  const missingEnv = validateRequiredEnv();
  res.json({
    success: true,
    status: 'ok',
    service: 'mindease-api',
    configured: missingEnv.length === 0,
    ...(missingEnv.length > 0 ? { missingEnv } : {}),
  });
});

router.use('/auth', authRoutes);
router.use('/wellness', wellnessRoutes);
router.use('/forecast', forecastRoutes);
router.use('/academic', academicRoutes);
router.use('/digital-twin', digitalTwinRoutes);
router.use('/challenges', challengeRoutes);
router.use('/privacy', privacyRoutes);

module.exports = router;

