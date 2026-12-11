const express = require('express');
const digitalTwinController = require('../controllers/digitalTwinController');
const { authenticate } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  simulationInputsSchema,
  saveScenarioSchema,
  compareScenariosSchema,
} = require('../validators/digitalTwinValidators');

const router = express.Router();

router.use(authenticate);

router.get('/profile', digitalTwinController.getProfile);
router.post('/simulate', validate(simulationInputsSchema), digitalTwinController.simulate);
router.get('/scenarios', digitalTwinController.listScenarios);
router.post('/scenarios', validate(saveScenarioSchema), digitalTwinController.saveScenario);
router.post('/scenarios/compare', validate(compareScenariosSchema), digitalTwinController.compareScenarios);
router.delete('/scenarios/:id', digitalTwinController.deleteScenario);

module.exports = router;

