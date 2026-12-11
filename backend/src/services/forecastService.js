const { getSupabaseClient } = require('../config/supabase');
const AppError = require('../utils/AppError');
const { computeAnalyticsFromCheckins } = require('./analyticsService');
const { clamp, round, mean } = require('../utils/math');

function buildForecastFromData(checkins = [], academicEvents = []) {
  const analytics = computeAnalyticsFromCheckins(checkins);
  const total = analytics.totalCheckins;

  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const upcomingEvents7d = academicEvents.filter((ev) => {
    if (ev.completed) return false;
    const due = new Date(ev.due_date);
    return due >= now && due <= in7Days;
  });

  const upcomingHours7d = upcomingEvents7d.reduce(
    (acc, ev) => acc + Number(ev.estimated_hours || 0),
    0
  );
  const highPriorityCount7d = upcomingEvents7d.filter(
    (ev) => ev.priority === 'high' || ev.priority === 'critical'
  ).length;

  let confidenceLevel = 'insufficient';
  let confidenceScore = 15;
  let dataSufficiencyMessage =
    'Log at least 3 daily check-ins to establish a personal baseline. Patterns become noticeably sharper after 7–14 days.';

  if (total >= 14) {
    confidenceLevel = 'high';
    confidenceScore = 85;
    dataSufficiencyMessage = `Based on ${total} personal check-ins and ${upcomingEvents7d.length} upcoming deadlines, your personal pattern baseline is well calibrated.`;
  } else if (total >= 7) {
    confidenceLevel = 'moderate';
    confidenceScore = 64;
    dataSufficiencyMessage = `Based on ${total} check-ins. Logging 7 more days will refine personal sensitivity estimates.`;
  } else if (total >= 3) {
    confidenceLevel = 'low';
    confidenceScore = 38;
    dataSufficiencyMessage = `Early estimate based on ${total} check-ins. Treat this as a gentle directional signal while your baseline builds.`;
  }

  if (!analytics.hasData) {
    return {
      hasEnoughData: false,
      confidence: {
        level: 'insufficient',
        score: 0,
        label: 'Waiting for Check-ins',
      },
      dataSufficiencyMessage,
      patternLevel: 'unknown',
      summary:
        'Record your first few daily wellness check-ins to unlock personal baseline comparisons and early stress pattern insights.',
      detectedPatterns: [],
      explanations: [],
      upcomingWorkload: {
        deadlinesNext7Days: upcomingEvents7d.length,
        estimatedHoursNext7Days: round(upcomingHours7d, 1),
        highPriorityCount: highPriorityCount7d,
      },
      forecastSeries: [],
      disclaimer:
        'MindEase identifies statistical patterns in your self-reported wellness and academic schedule. It does not diagnose, treat, or predict medical or mental health conditions.',
    };
  }

  const ordered = [...checkins].sort((a, b) =>
    String(a.checkin_date).localeCompare(String(b.checkin_date))
  );

  const baseline = analytics.baseline;
  const recent = analytics.recent7d;
  const trends = analytics.trends;
  const detectedPatterns = [];
  const explanations = [];

  // 1. Reduced sleep pattern check
  const sleepDelta = recent.sleepHours - baseline.sleepHours;
  const reducedSleep = sleepDelta <= -0.5 || recent.sleepHours < 6.5 || trends.sleepSlope < -0.12;
  if (reducedSleep) {
    detectedPatterns.push({
      id: 'reduced_sleep',
      title: 'Reduced Sleep Pattern',
      severity: recent.sleepHours < 6 || sleepDelta <= -1 ? 'elevated' : 'moderate',
      detail: `Your recent sleep average (${recent.sleepHours}h) is ${
        sleepDelta < 0 ? `${round(Math.abs(sleepDelta), 1)}h below` : 'near'
      } your personal baseline (${baseline.sleepHours}h).`,
    });
    explanations.push(
      `Sleep averaged ${recent.sleepHours}h recently compared to your ${baseline.sleepHours}h baseline.`
    );
  }

  // 2. Increasing stress trend check
  const increasingStress = trends.stressSlope >= 0.1 || recent.stress - baseline.stress >= 0.45;
  if (increasingStress) {
    detectedPatterns.push({
      id: 'increasing_stress',
      title: 'Rising Stress Trend',
      severity: recent.stress >= 3.8 || trends.stressSlope >= 0.2 ? 'elevated' : 'moderate',
      detail: `Stress has trended upward recently (recent average ${recent.stress}/5 vs baseline ${baseline.stress}/5).`,
    });
    explanations.push(
      `Recent stress (${recent.stress}/5) is trending above your baseline (${baseline.stress}/5).`
    );
  }

  // 3. Workload + wellness comparison
  const heavyUpcomingLoad = upcomingEvents7d.length >= 2 || upcomingHours7d >= 10 || recent.academicLoad >= 3.7;
  if (heavyUpcomingLoad) {
    detectedPatterns.push({
      id: 'workload_pressure',
      title: 'Concentrated Academic Load',
      severity: upcomingHours7d >= 16 || highPriorityCount7d >= 2 ? 'elevated' : 'moderate',
      detail: `You have ${upcomingEvents7d.length} upcoming deadline(s) (~${round(upcomingHours7d, 1)} estimated hours) in the next 7 days.`,
    });
    explanations.push(
      `${upcomingEvents7d.length} upcoming academic task(s) (~${round(upcomingHours7d, 1)}h) coincide with your current wellness window.`
    );
  }

  // 4. Combined signature matching against user's own history
  let historicalHighStressAfterCombo = 0;
  let historicalComboCount = 0;
  for (let i = 0; i < ordered.length - 1; i += 1) {
    const curr = ordered[i];
    const next = ordered[i + 1];
    const hadLowSleep = Number(curr.sleep_hours) <= baseline.sleepHours - 0.5;
    const hadHighLoad = Number(curr.academic_load ?? 3) >= Math.max(3.5, baseline.academicLoad);
    if (hadLowSleep && hadHighLoad) {
      historicalComboCount += 1;
      if (Number(next.stress) >= 4 || Number(next.stress) >= baseline.stress + 0.8) {
        historicalHighStressAfterCombo += 1;
      }
    }
  }

  if (reducedSleep && heavyUpcomingLoad) {
    const matchText =
      historicalComboCount > 0
        ? `In your own history, ${historicalHighStressAfterCombo} out of ${historicalComboCount} similar low-sleep + high-load periods were followed by elevated stress.`
        : 'Similar combinations of shorter sleep and concentrated deadlines commonly precede stressful study weeks.';
    detectedPatterns.push({
      id: 'sleep_workload_combo',
      title: 'Sleep Drop + Workload Overlap',
      severity: 'elevated',
      detail: `Your sleep duration has decreased while your academic workload has increased. ${matchText}`,
    });
    explanations.push(matchText);
  }

  // 5. Energy/Mood dip
  if (recent.energy - baseline.energy <= -0.5 || recent.mood - baseline.mood <= -0.5) {
    detectedPatterns.push({
      id: 'recovery_dip',
      title: 'Energy & Mood Recovery Dip',
      severity: 'moderate',
      detail: `Recent energy (${recent.energy}/5) or mood (${recent.mood}/5) sits slightly below your baseline.`,
    });
    explanations.push(
      `Energy (${recent.energy}/5) and mood (${recent.mood}/5) suggest your recovery buffer is thinner than usual.`
    );
  }

  // Compute cautious 5-day short-term estimate
  const latest = analytics.latestCheckin;
  const workloadStressNudge = clamp((upcomingHours7d - 8) * 0.035 + highPriorityCount7d * 0.12, -0.1, 0.75);
  const sleepStressNudge = clamp((baseline.sleepHours - recent.sleepHours) * 0.28, -0.35, 0.8);
  const trendNudge = clamp(trends.stressSlope * 1.4, -0.4, 0.6);

  const rawProjectedStress = clamp(
    mean([Number(latest.stress), recent.stress, baseline.stress]) +
      workloadStressNudge +
      sleepStressNudge +
      trendNudge * 0.5,
    1,
    5
  );

  let patternLevel = 'steady';
  if (rawProjectedStress >= 3.6 || detectedPatterns.filter((p) => p.severity === 'elevated').length >= 2) {
    patternLevel = 'elevated';
  } else if (rawProjectedStress >= 2.75 || detectedPatterns.length >= 2) {
    patternLevel = 'moderate';
  }

  const spread = total >= 14 ? 0.4 : total >= 7 ? 0.55 : 0.75;
  const forecastSeries = [];
  for (let dayOffset = 1; dayOffset <= 5; dayOffset += 1) {
    const targetDate = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000);
    const label = targetDate.toISOString().slice(0, 10);
    // Cautious decay back toward baseline across 5 days
    const weight = 1 - (dayOffset - 1) * 0.12;
    const estStress = clamp(baseline.stress + (rawProjectedStress - baseline.stress) * weight, 1, 5);
    const estEnergy = clamp(
      recent.energy - (estStress - baseline.stress) * 0.35 + (sleepDelta > 0 ? 0.15 : 0),
      1,
      5
    );
    forecastSeries.push({
      date: label,
      dayLabel: `Day +${dayOffset}`,
      projectedStress: round(estStress, 2),
      projectedEnergy: round(estEnergy, 2),
      baselineStress: baseline.stress,
      baselineEnergy: baseline.energy,
      lowerBound: round(clamp(estStress - spread, 1, 5), 2),
      upperBound: round(clamp(estStress + spread, 1, 5), 2),
    });
  }

  let summary = 'Your recent wellness metrics align closely with your personal baseline.';
  if (patternLevel === 'elevated') {
    summary =
      'Several personal signals (sleep, stress trend, or upcoming academic load) resemble periods when your stress previously climbed. Proactive recovery and pacing may help.';
  } else if (patternLevel === 'moderate') {
    summary =
      'Mild shifts in your sleep or upcoming academic load suggest keeping extra study breaks and sleep protection in place this week.';
  }

  return {
    hasEnoughData: total >= 3,
    confidence: {
      level: confidenceLevel,
      score: confidenceScore,
      label: `${confidenceLevel.charAt(0).toUpperCase() + confidenceLevel.slice(1)} Confidence`,
    },
    dataSufficiencyMessage,
    patternLevel,
    summary,
    baseline,
    recent7d: recent,
    trends,
    anomalies: analytics.anomalies,
    detectedPatterns,
    explanations:
      explanations.length > 0
        ? explanations
        : ['Your recent check-ins remain within your typical personal range.'],
    upcomingWorkload: {
      deadlinesNext7Days: upcomingEvents7d.length,
      estimatedHoursNext7Days: round(upcomingHours7d, 1),
      highPriorityCount: highPriorityCount7d,
    },
    forecastSeries,
    disclaimer:
      'MindEase identifies statistical patterns in your self-reported wellness and academic schedule. It does not diagnose, treat, or predict medical or mental health conditions.',
  };
}

async function getStressForecast(userId) {
  const supabase = getSupabaseClient();

  const [checkinsRes, eventsRes] = await Promise.all([
    supabase
      .from('wellness_checkins')
      .select('*')
      .eq('user_id', userId)
      .order('checkin_date', { ascending: true })
      .limit(90),
    supabase
      .from('academic_events')
      .select('*')
      .eq('user_id', userId)
      .order('due_date', { ascending: true }),
  ]);

  if (checkinsRes.error || eventsRes.error) {
    throw new AppError('Failed to compute stress pattern forecast', 500, 'DB_ERROR');
  }

  return buildForecastFromData(checkinsRes.data || [], eventsRes.data || []);
}

module.exports = {
  buildForecastFromData,
  getStressForecast,
};

