const asyncHandler = require('../utils/asyncHandler');
const challengeService = require('../services/challengeService');

const getOverview = asyncHandler(async (req, res) => {
  const data = await challengeService.getChallengesOverview(req.user.id);
  res.json({
    success: true,
    data,
  });
});

const start = asyncHandler(async (req, res) => {
  const userChallenge = await challengeService.startChallenge(req.user.id, req.body.challengeId);
  res.status(201).json({
    success: true,
    message: 'Challenge started — go at your own pace!',
    data: { userChallenge },
  });
});

const updateProgress = asyncHandler(async (req, res) => {
  const userChallenge = await challengeService.updateChallengeProgress(
    req.user.id,
    req.params.id,
    req.body
  );
  res.json({
    success: true,
    message:
      userChallenge.status === 'completed'
        ? 'Challenge completed! Wonderful self-care step.'
        : 'Challenge updated',
    data: { userChallenge },
  });
});

const submitFeedback = asyncHandler(async (req, res) => {
  const userChallenge = await challengeService.submitChallengeFeedback(
    req.user.id,
    req.params.id,
    req.body
  );
  res.json({
    success: true,
    message: 'Thank you for sharing how this challenge felt',
    data: { userChallenge },
  });
});

module.exports = {
  getOverview,
  start,
  updateProgress,
  submitFeedback,
};

