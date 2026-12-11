const { getSupabaseClient } = require('../config/supabase');
const AppError = require('../utils/AppError');
const { mean, stdDev, linearSlope, pearsonCorrelation, round } = require('../utils/math');

function computeAnalyticsFromCheckins(rawCheckins = []) {
  const ordered = [...rawCheckins].sort((a, b) =>
    String(a.checkin_date).localeCompare(String(b.checkin_date))
  );

  const totalCheckins = ordered.length;
  if (totalCheckins === 0) {
    return {
      hasData: false,
      totalCheckins: 0,
      latestCheckin: null,
      baseline: null,
      recent7d: null,
      trends: {
        moodSlope: 0,
        stressSlope: 0,
        energySlope: 0,
        sleepSlope: 0,
      },
      anomalies: [],
      correlations: {
        sleepVsStress: 0,
        sleepVsMood: 0,
        workloadVsStress: 0,
      },
      topTriggers: [],
      series: [],
    };
  }

  const moods = ordered.map((c) => Number(c.mood));
  const stresses = ordered.map((c) => Number(c.stress));
  const energies = ordered.map((c) => Number(c.energy));
  const sleeps = ordered.map((c) => Number(c.sleep_hours));
  const loads = ordered.map((c) => Number(c.academic_load ?? 3));

  const baseline = {
    mood: round(mean(moods), 2),
    stress: round(mean(stresses), 2),
    energy: round(mean(energies), 2),
    sleepHours: round(mean(sleeps), 2),
    academicLoad: round(mean(loads), 2),
    std: {
      mood: round(stdDev(moods), 2),
      stress: round(stdDev(stresses), 2),
      energy: round(stdDev(energies), 2),
      sleepHours: round(stdDev(sleeps), 2),
      academicLoad: round(stdDev(loads), 2),
    },
  };

  const recentSlice = ordered.slice(-7);
  const recent7d = {
    count: recentSlice.length,
    mood: round(mean(recentSlice.map((c) => c.mood)), 2),
    stress: round(mean(recentSlice.map((c) => c.stress)), 2),
    energy: round(mean(recentSlice.map((c) => c.energy)), 2),
    sleepHours: round(mean(recentSlice.map((c) => c.sleep_hours)), 2),
    academicLoad: round(mean(recentSlice.map((c) => c.academic_load ?? 3)), 2),
  };

  const trendSlice = ordered.slice(-14);
  const trends = {
    moodSlope: round(linearSlope(trendSlice.map((c) => c.mood)), 3),
    stressSlope: round(linearSlope(trendSlice.map((c) => c.stress)), 3),
    energySlope: round(linearSlope(trendSlice.map((c) => c.energy)), 3),
    sleepSlope: round(linearSlope(trendSlice.map((c) => c.sleep_hours)), 3),
    workloadSlope: round(linearSlope(trendSlice.map((c) => c.academic_load ?? 3)), 3),
  };

  const latestCheckin = ordered[ordered.length - 1];
  const anomalies = [];

  if (totalCheckins >= 4) {
    const sleepDelta = Number(latestCheckin.sleep_hours) - baseline.sleepHours;
    if (sleepDelta <= -1.0 || (baseline.std.sleepHours > 0 && sleepDelta / baseline.std.sleepHours <= -1.2)) {
      anomalies.push({
        metric: 'sleep',
        severity: sleepDelta <= -1.5 ? 'notable' : 'mild',
        message: `Latest sleep (${latestCheckin.sleep_hours}h) is ${round(Math.abs(sleepDelta), 1)}h below your personal baseline (${baseline.sleepHours}h).`,
      });
    }

    const stressDelta = Number(latestCheckin.stress) - baseline.stress;
    if (stressDelta >= 1.0 || (baseline.std.stress > 0 && stressDelta / baseline.std.stress >= 1.2)) {
      anomalies.push({
        metric: 'stress',
        severity: stressDelta >= 1.5 ? 'notable' : 'mild',
        message: `Latest stress (${latestCheckin.stress}/5) is ${round(stressDelta, 1)} points above your baseline (${baseline.stress}/5).`,
      });
    }

    const moodDelta = Number(latestCheckin.mood) - baseline.mood;
    if (moodDelta <= -1.0) {
      anomalies.push({
        metric: 'mood',
        severity: 'mild',
        message: `Latest mood (${latestCheckin.mood}/5) dipped below your personal average (${baseline.mood}/5).`,
      });
    }

    const energyDelta = Number(latestCheckin.energy) - baseline.energy;
    if (energyDelta <= -1.0) {
      anomalies.push({
        metric: 'energy',
        severity: 'mild',
        message: `Latest energy (${latestCheckin.energy}/5) is lower than your typical level (${baseline.energy}/5).`,
      });
    }
  }

  const correlations = {
    sleepVsStress: round(pearsonCorrelation(sleeps, stresses), 2),
    sleepVsMood: round(pearsonCorrelation(sleeps, moods), 2),
    workloadVsStress: round(pearsonCorrelation(loads, stresses), 2),
  };

  const triggerCounts = {};
  for (const row of ordered) {
    for (const tag of row.stress_triggers || []) {
      const normalized = String(tag).trim();
      if (!normalized) continue;
      triggerCounts[normalized] = (triggerCounts[normalized] || 0) + 1;
    }
  }
  const topTriggers = Object.entries(triggerCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([trigger, count]) => ({ trigger, count }));

  const series = ordered.map((row) => ({
    id: row.id,
    date: row.checkin_date,
    mood: Number(row.mood),
    stress: Number(row.stress),
    energy: Number(row.energy),
    sleepHours: Number(row.sleep_hours),
    academicLoad: Number(row.academic_load ?? 3),
    baselineMood: baseline.mood,
    baselineStress: baseline.stress,
    baselineSleep: baseline.sleepHours,
    baselineEnergy: baseline.energy,
  }));

  return {
    hasData: true,
    totalCheckins,
    latestCheckin,
    baseline,
    recent7d,
    trends,
    anomalies,
    correlations,
    topTriggers,
    series,
  };
}

async function getUserAnalytics(userId) {
  const supabase = getSupabaseClient();
  const { data: checkins, error } = await supabase
    .from('wellness_checkins')
    .select('*')
    .eq('user_id', userId)
    .order('checkin_date', { ascending: true })
    .limit(90);

  if (error) {
    throw new AppError('Failed to load wellness analytics', 500, 'DB_ERROR');
  }

  return computeAnalyticsFromCheckins(checkins || []);
}

module.exports = {
  computeAnalyticsFromCheckins,
  getUserAnalytics,
};

