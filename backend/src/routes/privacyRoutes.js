const express = require('express');
const privacyController = require('../controllers/privacyController');
const { authenticate } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  changePasswordSchema,
  deleteAccountSchema,
} = require('../validators/privacyValidators');

const router = express.Router();

router.use(authenticate);

router.get('/overview', privacyController.getOverview);
router.get('/export/json', privacyController.exportJson);
router.get('/export/csv', privacyController.exportCsv);
router.get('/export/pdf', privacyController.exportPdf);
router.delete('/records/:category/:id', privacyController.deleteRecord);
router.delete('/wellness-data', privacyController.deleteAllWellnessData);
router.post('/change-password', validate(changePasswordSchema), privacyController.changePassword);
router.post('/delete-account', validate(deleteAccountSchema), privacyController.deleteAccount);

module.exports = router;

