const asyncHandler = require('../utils/asyncHandler');
const wellnessService = require('../services/wellnessService');
const analyticsService = require('../services/analyticsService');
const forecastService = require('../services/forecastService');
const academicService = require('../services/academicService');
const challengeService = require('../services/challengeService');

const createOrUpsertCheckin = asyncHandler(async (req, res) => {
  const checkin = await wellnessService.upsertCheckin(req.user.id, req.body);
  const analytics = await analyticsService.getUserAnalytics(req.user.id);
  res.status(201).json({
    success: true,
    message: 'Daily wellness check-in saved',
    data: { checkin, analytics },
  });
});

const getCheckins = asyncHandler(async (req, res) => {
  const { limit, fromDate, toDate } = req.query;
  const checkins = await wellnessService.listCheckins(req.user.id, {
    limit: limit ? Number(limit) : 60,
    fromDate,
    toDate,
  });
  res.json({
    success: true,
    data: { checkins },
  });
});

const updateCheckin = asyncHandler(async (req, res) => {
  const checkin = await wellnessService.updateCheckin(req.user.id, req.params.id, req.body);
  res.json({
    success: true,
    message: 'Check-in updated',
    data: { checkin },
  });
});

const deleteCheckin = asyncHandler(async (req, res) => {
  await wellnessService.deleteCheckin(req.user.id, req.params.id);
  res.json({
    success: true,
    message: 'Check-in deleted',
  });
});

const getAnalytics = asyncHandler(async (req, res) => {
  const analytics = await analyticsService.getUserAnalytics(req.user.id);
  res.json({
    success: true,
    data: analytics,
  });
});

const getJournals = asyncHandler(async (req, res) => {
  const journals = await wellnessService.listJournals(req.user.id);
  res.json({
    success: true,
    data: { journals },
  });
});

const createJournal = asyncHandler(async (req, res) => {
  const journal = await wellnessService.createJournal(req.user.id, req.body);
  res.status(201).json({
    success: true,
    message: 'Journal entry saved',
    data: { journal },
  });
});

const getDashboardOverview = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const [analytics, forecast, academic, challenges] = await Promise.all([
    analyticsService.getUserAnalytics(userId),
    forecastService.getStressForecast(userId),
    academicService.getAcademicWorkloadAnalysis(userId),
    challengeService.getChallengesOverview(userId),
  ]);

  res.json({
    success: true,
    data: {
      user: req.user,
      analytics,
      forecast,
      academic: {
        summary: academic.analysis.summary,
        upcomingDeadlines: academic.analysis.upcomingDeadlines.slice(0, 5),
        suggestions: academic.analysis.suggestions,
      },
      challenges: {
        active: challenges.activeChallenges,
        badges: challenges.badges,
        personalized: challenges.personalizedChallenges.slice(0, 2),
      },
    },
  });
});

module.exports = {
  createOrUpsertCheckin,
  getCheckins,
  updateCheckin,
  deleteCheckin,
  getAnalytics,
  getJournals,
  createJournal,
  getDashboardOverview,
};

