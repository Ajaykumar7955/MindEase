const express = require('express');
const wellnessController = require('../controllers/wellnessController');
const { authenticate } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  checkinCreateSchema,
  checkinUpdateSchema,
  journalCreateSchema,
} = require('../validators/wellnessValidators');

const router = express.Router();

router.use(authenticate);

router.get('/dashboard', wellnessController.getDashboardOverview);
router.post('/checkins', validate(checkinCreateSchema), wellnessController.createOrUpsertCheckin);
router.get('/checkins', wellnessController.getCheckins);
router.patch('/checkins/:id', validate(checkinUpdateSchema), wellnessController.updateCheckin);
router.delete('/checkins/:id', wellnessController.deleteCheckin);
router.get('/analytics', wellnessController.getAnalytics);

router.get('/journals', wellnessController.getJournals);
router.post('/journals', validate(journalCreateSchema), wellnessController.createJournal);

module.exports = router;

