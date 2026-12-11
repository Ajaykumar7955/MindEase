const test = require('node:test');
const assert = require('node:assert/strict');

const { computeAnalyticsFromCheckins } = require('../src/services/analyticsService');
const { buildForecastFromData } = require('../src/services/forecastService');
const { analyzeAcademicWorkload } = require('../src/services/academicService');
const { buildBaselineSnapshot, runSimulationMath } = require('../src/services/digitalTwinService');
const { personalizeChallenges, computeBadges } = require('../src/services/challengeService');

test('analyticsService computes accurate baselines, trends, and correlations', () => {
  const checkins = [
    { id: '1', checkin_date: '2026-12-01', mood: 4, stress: 2, energy: 4, sleep_hours: 8.0, academic_load: 2, stress_triggers: [] },
    { id: '2', checkin_date: '2026-12-02', mood: 4, stress: 2, energy: 4, sleep_hours: 7.5, academic_load: 2, stress_triggers: [] },
    { id: '3', checkin_date: '2026-12-03', mood: 3, stress: 3, energy: 3, sleep_hours: 6.5, academic_load: 3, stress_triggers: ['Assignment'] },
    { id: '4', checkin_date: '2026-12-04', mood: 2, stress: 4, energy: 2, sleep_hours: 5.5, academic_load: 4, stress_triggers: ['Exam', 'Assignment'] },
    { id: '5', checkin_date: '2026-12-05', mood: 2, stress: 5, energy: 2, sleep_hours: 5.0, academic_load: 5, stress_triggers: ['Exam'] },
  ];

  const result = computeAnalyticsFromCheckins(checkins);
  assert.equal(result.hasData, true);
  assert.equal(result.totalCheckins, 5);
  assert.equal(result.baseline.mood, 3);
  assert.equal(result.baseline.stress, 3.2);
  assert.ok(result.trends.stressSlope > 0, 'Stress slope should be positive');
  assert.ok(result.trends.sleepSlope < 0, 'Sleep slope should be negative');
  assert.ok(result.correlations.sleepVsStress < -0.5, 'Less sleep should correlate negatively with stress');
  assert.equal(result.topTriggers[0].count, 2);
});

test('forecastService detects reduced sleep + workload overlap and gives explainable forecast', () => {
  const checkins = [
    { id: '1', checkin_date: '2026-12-01', mood: 4, stress: 2, energy: 4, sleep_hours: 8.0, academic_load: 2 },
    { id: '2', checkin_date: '2026-12-02', mood: 4, stress: 2, energy: 4, sleep_hours: 7.8, academic_load: 2 },
    { id: '3', checkin_date: '2026-12-03', mood: 3, stress: 3, energy: 3, sleep_hours: 6.2, academic_load: 4 },
    { id: '4', checkin_date: '2026-12-04', mood: 2, stress: 4, energy: 2, sleep_hours: 5.5, academic_load: 4 },
    { id: '5', checkin_date: '2026-12-05', mood: 2, stress: 4, energy: 2, sleep_hours: 5.3, academic_load: 5 },
    { id: '6', checkin_date: '2026-12-06', mood: 3, stress: 4, energy: 3, sleep_hours: 5.4, academic_load: 4 },
    { id: '7', checkin_date: '2026-12-07', mood: 2, stress: 4, energy: 2, sleep_hours: 5.5, academic_load: 4 },
  ];

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const in3Days = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const academicEvents = [
    { id: 'e1', title: 'Algorithms Exam', due_date: tomorrow, priority: 'critical', estimated_hours: 8, completed: false },
    { id: 'e2', title: 'OS Project', due_date: in3Days, priority: 'high', estimated_hours: 6, completed: false },
  ];

  const forecast = buildForecastFromData(checkins, academicEvents);
  assert.equal(forecast.hasEnoughData, true);
  assert.equal(forecast.confidence.level, 'moderate');
  assert.equal(forecast.forecastSeries.length, 5);
  assert.ok(forecast.detectedPatterns.some((p) => p.id === 'sleep_workload_combo'));
  assert.ok(forecast.explanations.length >= 2);
});

test('academicService detects 48-hour overlapping deadlines and busy weeks', () => {
  // Schedule both deadlines in the same upcoming Monday-Sunday ISO week regardless of current weekday
  const now = new Date();
  const daysUntilNextMonday = ((8 - now.getUTCDay()) % 7) || 7;
  const nextTue = new Date(now.getTime() + (daysUntilNextMonday + 1) * 24 * 60 * 60 * 1000).toISOString();
  const nextWed = new Date(now.getTime() + (daysUntilNextMonday + 2) * 24 * 60 * 60 * 1000).toISOString();

  const analysis = analyzeAcademicWorkload([
    {
      id: 'a1',
      title: 'Database Lab',
      category: 'assignment',
      due_date: nextTue,
      priority: 'high',
      estimated_hours: 7,
      progress: 0,
      completed: false,
    },
    {
      id: 'a2',
      title: 'Networks Quiz',
      category: 'examination',
      due_date: nextWed,
      priority: 'critical',
      estimated_hours: 8,
      progress: 0,
      completed: false,
    },
  ]);

  assert.equal(analysis.overlaps.length, 1);
  assert.equal(analysis.overlaps[0].count, 2);
  assert.ok(analysis.busyWeeks.length >= 1);
  assert.ok(analysis.suggestions.length >= 1);
});

test('digitalTwinService projects lower stress and higher mood when sleeping more and taking breaks', () => {
  const analytics = computeAnalyticsFromCheckins([
    { id: '1', checkin_date: '2026-12-01', mood: 3, stress: 4, energy: 2, sleep_hours: 5.5, academic_load: 4 },
    { id: '2', checkin_date: '2026-12-02', mood: 2, stress: 4, energy: 2, sleep_hours: 5.5, academic_load: 4 },
    { id: '3', checkin_date: '2026-12-03', mood: 3, stress: 3, energy: 3, sleep_hours: 6.5, academic_load: 3 },
  ]);

  const baseline = buildBaselineSnapshot(analytics, []);
  const outcomes = runSimulationMath(baseline, {
    sleepHours: 7.5,
    studyHours: baseline.studyHours,
    breakFrequency: 3,
    physicalActivityMinutes: 30,
    academicWorkloadLevel: baseline.academicWorkloadLevel,
  });

  assert.ok(outcomes.projectedStress < baseline.stress, 'Projected stress should decrease');
  assert.ok(outcomes.projectedMood > baseline.mood, 'Projected mood should increase');
  assert.ok(outcomes.projectedEnergy > baseline.energy, 'Projected energy should increase');
  assert.equal(outcomes.factorContributions.length, 5);
});

test('challengeService personalizes challenges and awards organic badges', () => {
  const analytics = computeAnalyticsFromCheckins([
    { id: '1', checkin_date: '2026-12-07', mood: 3, stress: 4, energy: 3, sleep_hours: 5.5, academic_load: 4 },
  ]);
  const catalog = [
    { id: 'c1', title: 'Consistent bedtime', category: 'sleep_improvement' },
    { id: 'c2', title: 'Walk', category: 'physical_activity' },
  ];
  const personalized = personalizeChallenges(catalog, analytics);
  assert.equal(personalized[0].personalized, true);

  const badges = computeBadges([
    {
      status: 'completed',
      completed_at: new Date().toISOString(),
      wellness_challenges: { badge_name: 'Sleep Guardian', badge_icon: 'bed', category: 'sleep_improvement' },
    },
  ]);
  assert.equal(badges.totalCompleted, 1);
  assert.ok(badges.earnedBadges.some((b) => b.name === 'Sleep Guardian'));
  assert.ok(badges.earnedBadges.some((b) => b.name === 'First Gentle Step'));
});

