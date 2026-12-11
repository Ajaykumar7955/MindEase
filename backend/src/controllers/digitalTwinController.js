const asyncHandler = require('../utils/asyncHandler');
const digitalTwinService = require('../services/digitalTwinService');

const getProfile = asyncHandler(async (req, res) => {
  const data = await digitalTwinService.getDigitalTwinProfile(req.user.id);
  res.json({
    success: true,
    data,
  });
});

const simulate = asyncHandler(async (req, res) => {
  const result = await digitalTwinService.simulateScenario(req.user.id, req.body);
  res.json({
    success: true,
    data: result,
  });
});

const saveScenario = asyncHandler(async (req, res) => {
  const scenario = await digitalTwinService.saveScenario(req.user.id, req.body);
  res.status(201).json({
    success: true,
    message: 'Simulation scenario saved',
    data: { scenario },
  });
});

const listScenarios = asyncHandler(async (req, res) => {
  const scenarios = await digitalTwinService.listScenarios(req.user.id);
  res.json({
    success: true,
    data: { scenarios },
  });
});

const compareScenarios = asyncHandler(async (req, res) => {
  const scenarios = await digitalTwinService.compareScenarios(req.user.id, req.body.scenarioIds);
  res.json({
    success: true,
    data: { scenarios },
  });
});

const deleteScenario = asyncHandler(async (req, res) => {
  await digitalTwinService.deleteScenario(req.user.id, req.params.id);
  res.json({
    success: true,
    message: 'Scenario deleted',
  });
});

module.exports = {
  getProfile,
  simulate,
  saveScenario,
  listScenarios,
  compareScenarios,
  deleteScenario,
};

