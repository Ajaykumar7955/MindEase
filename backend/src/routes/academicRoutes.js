const express = require('express');
const academicController = require('../controllers/academicController');
const { authenticate } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  academicCreateSchema,
  academicUpdateSchema,
} = require('../validators/academicValidators');

const router = express.Router();

router.use(authenticate);

router.get('/', academicController.listEvents);
router.post('/', validate(academicCreateSchema), academicController.createEvent);
router.get('/analysis', academicController.analyzeWorkload);
router.patch('/:id', validate(academicUpdateSchema), academicController.updateEvent);
router.delete('/:id', academicController.deleteEvent);

module.exports = router;

