const { getSupabaseClient } = require('../config/supabase');
const AppError = require('../utils/AppError');
const { computeAnalyticsFromCheckins } = require('./analyticsService');

function personalizeChallenges(catalog = [], analytics) {
  const recent = analytics?.recent7d;
  return catalog.map((ch) => {
    let personalized = false;
    let personalizedReason = 'Supports steady student well-being.';

    if (recent) {
      if (
        recent.sleepHours < 6.6 &&
        (ch.category === 'sleep_improvement' || ch.category === 'digital_wellness')
      ) {
        personalized = true;
        personalizedReason = `Suggested because your recent sleep averaged ${recent.sleepHours}h.`;
      } else if (recent.stress >= 3.4 && (ch.category === 'relaxation' || ch.category === 'study_life_balance')) {
        personalized = true;
        personalizedReason = `Suggested because your recent stress (${recent.stress}/5) has been elevated.`;
      } else if (recent.energy <= 2.8 && ch.category === 'physical_activity') {
        personalized = true;
        personalizedReason = `Suggested to gently lift energy (recently ${recent.energy}/5).`;
      } else if (recent.mood <= 2.8 && (ch.category === 'mindfulness' || ch.category === 'social_connection')) {
        personalized = true;
        personalizedReason = `Suggested to support mood and grounding (recently ${recent.mood}/5).`;
      }
    }

    return {
      ...ch,
      personalized,
      personalizedReason,
    };
  });
}

function computeBadges(userChallenges = []) {
  const completed = userChallenges.filter((uc) => uc.status === 'completed');
  const totalCompleted = completed.length;

  const badgeSet = new Map();
  for (const uc of completed) {
    const ch = uc.wellness_challenges;
    if (ch?.badge_name) {
      badgeSet.set(ch.badge_name, {
        name: ch.badge_name,
        icon: ch.badge_icon || 'sparkles',
        category: ch.category,
        earnedAt: uc.completed_at || uc.updated_at,
      });
    }
  }

  const milestones = [];
  if (totalCompleted >= 1) {
    milestones.push({
      name: 'First Gentle Step',
      icon: 'award',
      category: 'milestone',
      description: 'Completed your first MindEase wellness challenge.',
    });
  }
  if (totalCompleted >= 3) {
    milestones.push({
      name: 'Mindful Explorer',
      icon: 'compass',
      category: 'milestone',
      description: 'Completed 3 wellness challenges at your own pace.',
    });
  }
  if (totalCompleted >= 7) {
    milestones.push({
      name: 'Steady Rhythm',
      icon: 'sun',
      category: 'milestone',
      description: 'Completed 7 supportive wellness practices.',
    });
  }

  return {
    totalCompleted,
    earnedBadges: [...Array.from(badgeSet.values()), ...milestones],
  };
}

async function getChallengesOverview(userId) {
  const supabase = getSupabaseClient();

  const [catalogRes, userChallengesRes, checkinsRes] = await Promise.all([
    supabase
      .from('wellness_challenges')
      .select('*')
      .eq('is_active', true)
      .order('frequency', { ascending: true }),
    supabase
      .from('user_challenges')
      .select('*, wellness_challenges(*)')
      .eq('user_id', userId)
      .order('started_at', { ascending: false }),
    supabase
      .from('wellness_checkins')
      .select('*')
      .eq('user_id', userId)
      .order('checkin_date', { ascending: true })
      .limit(30),
  ]);

  if (catalogRes.error || userChallengesRes.error || checkinsRes.error) {
    throw new AppError('Failed to load wellness challenges', 500, 'DB_ERROR');
  }

  const analytics = computeAnalyticsFromCheckins(checkinsRes.data || []);
  const catalog = personalizeChallenges(catalogRes.data || [], analytics);
  const userChallenges = userChallengesRes.data || [];

  const activeChallenges = userChallenges.filter((uc) => uc.status === 'active');
  const history = userChallenges.filter((uc) => uc.status !== 'active');
  const badges = computeBadges(userChallenges);

  return {
    catalog,
    dailyChallenges: catalog.filter((c) => c.frequency === 'daily'),
    weeklyChallenges: catalog.filter((c) => c.frequency === 'weekly'),
    personalizedChallenges: catalog.filter((c) => c.personalized),
    activeChallenges,
    history,
    badges,
    encouragement:
      'Challenges are always optional. Skip or pause anytime with zero penalties — participation is about caring for your energy, not perfection.',
  };
}

async function startChallenge(userId, challengeId) {
  const supabase = getSupabaseClient();

  const { data: challenge, error: chErr } = await supabase
    .from('wellness_challenges')
    .select('*')
    .eq('id', challengeId)
    .eq('is_active', true)
    .single();

  if (chErr || !challenge) {
    throw new AppError('Challenge not found', 404, 'NOT_FOUND');
  }

  const { data: existingActive } = await supabase
    .from('user_challenges')
    .select('*')
    .eq('user_id', userId)
    .eq('challenge_id', challengeId)
    .eq('status', 'active')
    .maybeSingle();

  if (existingActive) {
    return existingActive;
  }

  const { data, error } = await supabase
    .from('user_challenges')
    .insert({
      user_id: userId,
      challenge_id: challengeId,
      status: 'active',
      progress_count: 0,
      target_count: challenge.target_count,
    })
    .select('*, wellness_challenges(*)')
    .single();

  if (error || !data) {
    throw new AppError('Failed to start challenge', 500, 'DB_ERROR');
  }

  return data;
}

async function updateChallengeProgress(userId, userChallengeId, { increment = 1, status }) {
  const supabase = getSupabaseClient();

  const { data: current, error: findErr } = await supabase
    .from('user_challenges')
    .select('*')
    .eq('id', userChallengeId)
    .eq('user_id', userId)
    .single();

  if (findErr || !current) {
    throw new AppError('Active challenge entry not found', 404, 'NOT_FOUND');
  }

  const updatePayload = {};

  if (status === 'skipped' || status === 'paused') {
    updatePayload.status = status;
  } else {
    const nextProgress = Math.min(current.target_count, current.progress_count + increment);
    updatePayload.progress_count = nextProgress;
    if (status === 'completed' || nextProgress >= current.target_count) {
      updatePayload.status = 'completed';
      updatePayload.progress_count = current.target_count;
      updatePayload.completed_at = new Date().toISOString();
    } else if (status === 'active') {
      updatePayload.status = 'active';
    }
  }

  const { data, error } = await supabase
    .from('user_challenges')
    .update(updatePayload)
    .eq('id', userChallengeId)
    .eq('user_id', userId)
    .select('*, wellness_challenges(*)')
    .single();

  if (error || !data) {
    throw new AppError('Failed to update challenge progress', 500, 'DB_ERROR');
  }

  return data;
}

async function submitChallengeFeedback(userId, userChallengeId, { helpful, reflectionNote }) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('user_challenges')
    .update({
      helpful,
      reflection_note: reflectionNote || null,
    })
    .eq('id', userChallengeId)
    .eq('user_id', userId)
    .select('*, wellness_challenges(*)')
    .single();

  if (error || !data) {
    throw new AppError('Challenge entry not found', 404, 'NOT_FOUND');
  }

  return data;
}

module.exports = {
  personalizeChallenges,
  computeBadges,
  getChallengesOverview,
  startChallenge,
  updateChallengeProgress,
  submitChallengeFeedback,
};

