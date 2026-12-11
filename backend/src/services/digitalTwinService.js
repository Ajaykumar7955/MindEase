const { getSupabaseClient } = require('../config/supabase');
const AppError = require('../utils/AppError');
const { computeAnalyticsFromCheckins } = require('./analyticsService');
const { clamp, round } = require('../utils/math');

function buildBaselineSnapshot(analytics, upcomingEvents = []) {
  const activeCount = upcomingEvents.filter((e) => !e.completed).length;
  if (!analytics.hasData) {
    return {
      hasRecordedData: false,
      totalCheckins: 0,
      mood: 3.2,
      stress: 2.8,
      energy: 3.1,
      sleepHours: 7.0,
      studyHours: 5.0,
      breakFrequency: 1,
      physicalActivityMinutes: 20,
      academicWorkloadLevel: clamp(Math.round(3 + activeCount * 0.8), 1, 10),
      correlations: { sleepVsStress: -0.35, sleepVsMood: 0.35, workloadVsStress: 0.4 },
    };
  }

  const base = analytics.baseline;
  return {
    hasRecordedData: true,
    totalCheckins: analytics.totalCheckins,
    mood: base.mood,
    stress: base.stress,
    energy: base.energy,
    sleepHours: base.sleepHours,
    studyHours: round(clamp(3 + (base.academicLoad - 1) * 1.5, 2, 10), 1),
    breakFrequency: 1,
    physicalActivityMinutes: 20,
    academicWorkloadLevel: round(clamp(base.academicLoad * 1.8, 1, 10), 1),
    correlations: analytics.correlations,
  };
}

function runSimulationMath(baseline, inputs) {
  // Blend personal correlation magnitude with transparent bounded priors when sample size is small
  const n = baseline.totalCheckins || 0;
  const personalWeight = clamp(n / 20, 0, 0.7);
  const sleepStressSensitivity =
    0.32 * (1 - personalWeight) +
    clamp(Math.abs(baseline.correlations?.sleepVsStress || 0.35), 0.15, 0.65) * personalWeight;

  const sleepMoodSensitivity =
    0.26 * (1 - personalWeight) +
    clamp(Math.abs(baseline.correlations?.sleepVsMood || 0.3), 0.12, 0.6) * personalWeight;

  const loadStressSensitivity =
    0.16 * (1 - personalWeight) +
    clamp(Math.abs(baseline.correlations?.workloadVsStress || 0.35), 0.12, 0.55) * personalWeight;

  const dSleep = Number(inputs.sleepHours) - Number(baseline.sleepHours);
  const dStudy = Number(inputs.studyHours) - Number(baseline.studyHours);
  const dBreaks = Number(inputs.breakFrequency) - Number(baseline.breakFrequency);
  const dActivity = (Number(inputs.physicalActivityMinutes) - Number(baseline.physicalActivityMinutes)) / 15;
  const dWorkload = (Number(inputs.academicWorkloadLevel) - Number(baseline.academicWorkloadLevel)) / 2;

  // Diminishing returns above 8.5h sleep or > 9h study fatigue
  const effectiveSleepDelta =
    Number(inputs.sleepHours) > 8.5
      ? (8.5 - Number(baseline.sleepHours)) + (Number(inputs.sleepHours) - 8.5) * 0.25
      : dSleep;

  const stressSleepEffect = -effectiveSleepDelta * sleepStressSensitivity;
  const stressStudyEffect = dStudy * 0.12 + (Number(inputs.studyHours) > 9 ? (Number(inputs.studyHours) - 9) * 0.1 : 0);
  const stressBreakEffect = -dBreaks * 0.16;
  const stressActivityEffect = -dActivity * 0.11;
  const stressWorkloadEffect = dWorkload * loadStressSensitivity;

  const projectedStress = round(
    clamp(
      baseline.stress +
        stressSleepEffect +
        stressStudyEffect +
        stressBreakEffect +
        stressActivityEffect +
        stressWorkloadEffect,
      1,
      5
    ),
    2
  );

  const moodSleepEffect = effectiveSleepDelta * sleepMoodSensitivity;
  const moodActivityEffect = dActivity * 0.14;
  const moodBreakEffect = dBreaks * 0.11;
  const moodLoadEffect = -(dWorkload * 0.12 + Math.max(0, dStudy) * 0.06);

  const projectedMood = round(
    clamp(baseline.mood + moodSleepEffect + moodActivityEffect + moodBreakEffect + moodLoadEffect, 1, 5),
    2
  );

  const energySleepEffect = effectiveSleepDelta * 0.34;
  const energyActivityEffect = dActivity * 0.15;
  const energyBreakEffect = dBreaks * 0.12;
  const energyFatigueEffect = -(Math.max(0, dStudy) * 0.09 + Math.max(0, dWorkload) * 0.08);

  const projectedEnergy = round(
    clamp(
      baseline.energy + energySleepEffect + energyActivityEffect + energyBreakEffect + energyFatigueEffect,
      1,
      5
    ),
    2
  );

  const balanceIndex = (mood, stress, energy) =>
    round(clamp(((mood + energy + (6 - stress)) / 15) * 100, 0, 100), 1);

  const baselineBalance = balanceIndex(baseline.mood, baseline.stress, baseline.energy);
  const projectedBalance = balanceIndex(projectedMood, projectedStress, projectedEnergy);

  const factorContributions = [
    {
      factor: 'Sleep Duration',
      stressDelta: round(stressSleepEffect, 2),
      moodDelta: round(moodSleepEffect, 2),
      energyDelta: round(energySleepEffect, 2),
    },
    {
      factor: 'Study Hours',
      stressDelta: round(stressStudyEffect, 2),
      moodDelta: round(-Math.max(0, dStudy) * 0.06, 2),
      energyDelta: round(-Math.max(0, dStudy) * 0.09, 2),
    },
    {
      factor: 'Study Break Frequency',
      stressDelta: round(stressBreakEffect, 2),
      moodDelta: round(moodBreakEffect, 2),
      energyDelta: round(energyBreakEffect, 2),
    },
    {
      factor: 'Physical Activity',
      stressDelta: round(stressActivityEffect, 2),
      moodDelta: round(moodActivityEffect, 2),
      energyDelta: round(energyActivityEffect, 2),
    },
    {
      factor: 'Academic Workload',
      stressDelta: round(stressWorkloadEffect, 2),
      moodDelta: round(-dWorkload * 0.12, 2),
      energyDelta: round(-Math.max(0, dWorkload) * 0.08, 2),
    },
  ];

  return {
    projectedMood,
    projectedStress,
    projectedEnergy,
    projectedBalance,
    baselineBalance,
    deltas: {
      mood: round(projectedMood - baseline.mood, 2),
      stress: round(projectedStress - baseline.stress, 2),
      energy: round(projectedEnergy - baseline.energy, 2),
      balance: round(projectedBalance - baselineBalance, 1),
    },
    factorContributions,
    methodology: {
      personalHistoryWeight: round(personalWeight * 100, 0),
      sleepStressSensitivity: round(sleepStressSensitivity, 2),
      sleepMoodSensitivity: round(sleepMoodSensitivity, 2),
      loadStressSensitivity: round(loadStressSensitivity, 2),
    },
    disclaimer:
      'Exploratory statistical simulation derived from your recorded patterns and general student wellness coefficients. Results are hypothetical estimates, not guaranteed outcomes or medical predictions.',
  };
}

async function getDigitalTwinProfile(userId) {
  const supabase = getSupabaseClient();
  const [checkinsRes, eventsRes, scenariosRes] = await Promise.all([
    supabase
      .from('wellness_checkins')
      .select('*')
      .eq('user_id', userId)
      .order('checkin_date', { ascending: true })
      .limit(90),
    supabase.from('academic_events').select('*').eq('user_id', userId),
    supabase
      .from('wellness_scenarios')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  if (checkinsRes.error || eventsRes.error || scenariosRes.error) {
    throw new AppError('Failed to load Digital Twin profile', 500, 'DB_ERROR');
  }

  const analytics = computeAnalyticsFromCheckins(checkinsRes.data || []);
  const baseline = buildBaselineSnapshot(analytics, eventsRes.data || []);

  return {
    baseline,
    historicalPatterns: {
      correlations: analytics.correlations,
      trends: analytics.trends,
      topTriggers: analytics.topTriggers,
    },
    savedScenarios: scenariosRes.data || [],
  };
}

async function simulateScenario(userId, inputs) {
  const profile = await getDigitalTwinProfile(userId);
  const outcomes = runSimulationMath(profile.baseline, inputs);
  return {
    baseline: profile.baseline,
    inputs,
    outcomes,
  };
}

async function saveScenario(userId, payload) {
  const supabase = getSupabaseClient();
  const profile = await getDigitalTwinProfile(userId);
  const outcomes = runSimulationMath(profile.baseline, payload.inputs);

  const { data, error } = await supabase
    .from('wellness_scenarios')
    .insert({
      user_id: userId,
      name: payload.name,
      description: payload.description || null,
      inputs: payload.inputs,
      baseline_snapshot: profile.baseline,
      projected_outcomes: outcomes,
      is_favorite: Boolean(payload.isFavorite),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new AppError('Failed to save wellness scenario', 500, 'DB_ERROR');
  }

  return data;
}

async function listScenarios(userId) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('wellness_scenarios')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new AppError('Failed to load saved scenarios', 500, 'DB_ERROR');
  }
  return data || [];
}

async function compareScenarios(userId, scenarioIds) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('wellness_scenarios')
    .select('*')
    .eq('user_id', userId)
    .in('id', scenarioIds);

  if (error) {
    throw new AppError('Failed to compare scenarios', 500, 'DB_ERROR');
  }
  return data || [];
}

async function deleteScenario(userId, scenarioId) {
  const supabase = getSupabaseClient();
  const { error, count } = await supabase
    .from('wellness_scenarios')
    .delete({ count: 'exact' })
    .eq('id', scenarioId)
    .eq('user_id', userId);

  if (error) {
    throw new AppError('Failed to delete scenario', 500, 'DB_ERROR');
  }
  if (!count) {
    throw new AppError('Scenario not found', 404, 'NOT_FOUND');
  }
  return { deleted: true };
}

module.exports = {
  buildBaselineSnapshot,
  runSimulationMath,
  getDigitalTwinProfile,
  simulateScenario,
  saveScenario,
  listScenarios,
  compareScenarios,
  deleteScenario,
};

