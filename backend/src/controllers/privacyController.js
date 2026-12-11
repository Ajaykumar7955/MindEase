const asyncHandler = require('../utils/asyncHandler');
const privacyService = require('../services/privacyService');
const { clearAuthCookies } = require('../utils/jwt');

const getOverview = asyncHandler(async (req, res) => {
  const data = await privacyService.getPrivacyOverview(req.user.id);
  res.json({
    success: true,
    data,
  });
});

const exportJson = asyncHandler(async (req, res) => {
  const bundle = await privacyService.collectAllUserData(req.user.id);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="mindease-personal-data.json"');
  res.send(JSON.stringify(bundle, null, 2));
});

const exportCsv = asyncHandler(async (req, res) => {
  const csv = await privacyService.generateCsvExport(req.user.id);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="mindease-wellness-records.csv"');
  res.send(csv);
});

const exportPdf = asyncHandler(async (req, res) => {
  const pdfBuffer = await privacyService.generatePdfReportBuffer(req.user.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="mindease-wellness-report.pdf"');
  res.send(pdfBuffer);
});

const deleteRecord = asyncHandler(async (req, res) => {
  const { category, id } = req.params;
  const result = await privacyService.deleteIndividualRecord(req.user.id, category, id);
  res.json({
    success: true,
    message: 'Record permanently deleted',
    data: result,
  });
});

const deleteAllWellnessData = asyncHandler(async (req, res) => {
  const result = await privacyService.deleteAllWellnessData(req.user.id);
  res.json({
    success: true,
    message: 'All wellness, academic, and simulation records have been deleted',
    data: result,
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const result = await privacyService.changePassword(req.user.id, req.body);
  res.json({
    success: true,
    message: result.message,
  });
});

const deleteAccount = asyncHandler(async (req, res) => {
  await privacyService.deleteAccount(req.user.id, req.body);
  clearAuthCookies(res);
  res.json({
    success: true,
    message: 'Your MindEase account and all associated data have been permanently deleted',
  });
});

module.exports = {
  getOverview,
  exportJson,
  exportCsv,
  exportPdf,
  deleteRecord,
  deleteAllWellnessData,
  changePassword,
  deleteAccount,
};

