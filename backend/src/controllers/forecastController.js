const asyncHandler = require('../utils/asyncHandler');
const forecastService = require('../services/forecastService');

const getForecast = asyncHandler(async (req, res) => {
  const forecast = await forecastService.getStressForecast(req.user.id);
  res.json({
    success: true,
    data: forecast,
  });
});

const getDetectedPatterns = asyncHandler(async (req, res) => {
  const forecast = await forecastService.getStressForecast(req.user.id);
  res.json({
    success: true,
    data: {
      patternLevel: forecast.patternLevel,
      confidence: forecast.confidence,
      dataSufficiencyMessage: forecast.dataSufficiencyMessage,
      detectedPatterns: forecast.detectedPatterns,
      explanations: forecast.explanations,
      anomalies: forecast.anomalies || [],
    },
  });
});

module.exports = {
  getForecast,
  getDetectedPatterns,
};

