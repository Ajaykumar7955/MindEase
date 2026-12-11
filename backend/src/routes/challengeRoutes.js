const express = require('express');
const challengeController = require('../controllers/challengeController');
const { authenticate } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  startChallengeSchema,
  updateChallengeProgressSchema,
  challengeFeedbackSchema,
} = require('../validators/challengeValidators');

const router = express.Router();

router.use(authenticate);

router.get('/', challengeController.getOverview);
router.post('/start', validate(startChallengeSchema), challengeController.start);
router.patch('/:id/progress', validate(updateChallengeProgressSchema), challengeController.updateProgress);
router.post('/:id/feedback', validate(challengeFeedbackSchema), challengeController.submitFeedback);

module.exports = router;

