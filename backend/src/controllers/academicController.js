const asyncHandler = require('../utils/asyncHandler');
const academicService = require('../services/academicService');

const listEvents = asyncHandler(async (req, res) => {
  const events = await academicService.listAcademicEvents(req.user.id);
  res.json({
    success: true,
    data: { events },
  });
});

const createEvent = asyncHandler(async (req, res) => {
  const event = await academicService.createAcademicEvent(req.user.id, req.body);
  res.status(201).json({
    success: true,
    message: 'Academic event added',
    data: { event },
  });
});

const updateEvent = asyncHandler(async (req, res) => {
  const event = await academicService.updateAcademicEvent(req.user.id, req.params.id, req.body);
  res.json({
    success: true,
    message: 'Academic event updated',
    data: { event },
  });
});

const deleteEvent = asyncHandler(async (req, res) => {
  await academicService.deleteAcademicEvent(req.user.id, req.params.id);
  res.json({
    success: true,
    message: 'Academic event deleted',
  });
});

const analyzeWorkload = asyncHandler(async (req, res) => {
  const data = await academicService.getAcademicWorkloadAnalysis(req.user.id);
  res.json({
    success: true,
    data,
  });
});

module.exports = {
  listEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  analyzeWorkload,
};

