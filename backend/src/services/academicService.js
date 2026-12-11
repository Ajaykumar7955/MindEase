const { getSupabaseClient } = require('../config/supabase');
const AppError = require('../utils/AppError');
const { round } = require('../utils/math');

function getWeekStartIso(dateObj) {
  const d = new Date(dateObj);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function analyzeAcademicWorkload(events = []) {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const activeEvents = events
    .filter((ev) => !ev.completed)
    .sort((a, b) => new Date(a.due_date) - new Date(b.due_date));

  const upcoming7d = activeEvents.filter((ev) => {
    const due = new Date(ev.due_date);
    return due >= now && due <= in7Days;
  });

  const upcoming14d = activeEvents.filter((ev) => {
    const due = new Date(ev.due_date);
    return due >= now && due <= in14Days;
  });

  const overdue = activeEvents.filter((ev) => new Date(ev.due_date) < now);

  const remainingHours = (ev) => {
    const total = Number(ev.estimated_hours || 0);
    const pct = Number(ev.progress || 0);
    return Math.max(0, total * (1 - pct / 100));
  };

  const totalRemainingHours = round(activeEvents.reduce((acc, ev) => acc + remainingHours(ev), 0), 1);
  const hoursNext7Days = round(upcoming7d.reduce((acc, ev) => acc + remainingHours(ev), 0), 1);
  const hoursNext14Days = round(upcoming14d.reduce((acc, ev) => acc + remainingHours(ev), 0), 1);

  // Overlapping deadline detection (within 48 hours of another active event)
  const overlaps = [];
  for (let i = 0; i < activeEvents.length; i += 1) {
    const cluster = [activeEvents[i]];
    const t0 = new Date(activeEvents[i].due_date).getTime();
    for (let j = i + 1; j < activeEvents.length; j += 1) {
      const tj = new Date(activeEvents[j].due_date).getTime();
      if (tj - t0 <= 48 * 60 * 60 * 1000) {
        cluster.push(activeEvents[j]);
      } else {
        break;
      }
    }
    if (cluster.length >= 2) {
      const alreadyCovered = overlaps.some((ov) =>
        cluster.every((item) => ov.eventIds.includes(item.id))
      );
      if (!alreadyCovered) {
        overlaps.push({
          windowStart: cluster[0].due_date,
          windowEnd: cluster[cluster.length - 1].due_date,
          count: cluster.length,
          totalRemainingHours: round(cluster.reduce((s, e) => s + remainingHours(e), 0), 1),
          eventIds: cluster.map((e) => e.id),
          titles: cluster.map((e) => e.title),
        });
      }
    }
  }

  // Group into weekly buckets for next 6 weeks
  const weeklyMap = new Map();
  for (let w = 0; w < 6; w += 1) {
    const wkDate = new Date(now.getTime() + w * 7 * 24 * 60 * 60 * 1000);
    const wkStart = getWeekStartIso(wkDate);
    if (!weeklyMap.has(wkStart)) {
      weeklyMap.set(wkStart, {
        weekStart: wkStart,
        label: `Week of ${wkStart.slice(5)}`,
        taskCount: 0,
        estimatedHours: 0,
        highPriorityCount: 0,
        isBusyWeek: false,
      });
    }
  }

  for (const ev of activeEvents) {
    const wkStart = getWeekStartIso(new Date(ev.due_date));
    if (weeklyMap.has(wkStart)) {
      const bucket = weeklyMap.get(wkStart);
      bucket.taskCount += 1;
      bucket.estimatedHours = round(bucket.estimatedHours + remainingHours(ev), 1);
      if (ev.priority === 'high' || ev.priority === 'critical') {
        bucket.highPriorityCount += 1;
      }
    }
  }

  const weeklyLoad = Array.from(weeklyMap.values()).map((bucket) => ({
    ...bucket,
    isBusyWeek: bucket.estimatedHours >= 12 || bucket.taskCount >= 3 || bucket.highPriorityCount >= 2,
  }));

  const busyWeeks = weeklyLoad.filter((w) => w.isBusyWeek);

  // Category distribution
  const categoryBreakdownMap = {};
  for (const ev of activeEvents) {
    categoryBreakdownMap[ev.category] = (categoryBreakdownMap[ev.category] || 0) + 1;
  }
  const categoryBreakdown = Object.entries(categoryBreakdownMap).map(([category, count]) => ({
    category,
    count,
  }));

  // Smart scheduling suggestions
  const suggestions = [];
  if (overdue.length > 0) {
    suggestions.push(
      `You have ${overdue.length} past-due task(s). Prioritize updating their status or dedicating a focused 45-minute triage block today.`
    );
  }
  if (upcoming7d.length >= 2) {
    const dailyTarget = round(Math.max(0.5, hoursNext7Days / 6), 1);
    suggestions.push(
      `You have ${upcoming7d.length} upcoming academic tasks this week (~${hoursNext7Days}h remaining). Consider distributing ~${dailyTarget} hours per day across multiple days.`
    );
  } else if (upcoming7d.length === 1) {
    suggestions.push(
      `Your upcoming task "${upcoming7d[0].title}" has ~${round(remainingHours(upcoming7d[0]), 1)}h remaining. Splitting preparation into 2–3 shorter blocks keeps evening stress lower.`
    );
  }

  if (overlaps.length > 0) {
    const first = overlaps[0];
    suggestions.push(
      `Overlapping deadlines detected: ${first.titles.join(' & ')} fall within 48 hours of each other. Start the higher-effort item at least 3 days early.`
    );
  }

  if (busyWeeks.length > 0 && busyWeeks[0].weekStart !== weeklyLoad[0]?.weekStart) {
    suggestions.push(
      `Peak week ahead: ${busyWeeks[0].label} currently carries ${busyWeeks[0].taskCount} deadlines (${busyWeeks[0].estimatedHours}h). Front-load outline or setup work this week.`
    );
  }

  if (suggestions.length === 0) {
    suggestions.push(
      'Your upcoming academic calendar looks steady. Maintaining consistent daily study blocks and scheduled breaks will keep workload balanced.'
    );
  }

  return {
    summary: {
      totalEvents: events.length,
      activeCount: activeEvents.length,
      completedCount: events.length - activeEvents.length,
      overdueCount: overdue.length,
      upcoming7DaysCount: upcoming7d.length,
      upcoming14DaysCount: upcoming14d.length,
      totalRemainingHours,
      hoursNext7Days,
      hoursNext14Days,
    },
    upcomingDeadlines: activeEvents.slice(0, 8),
    overlaps,
    weeklyLoad,
    busyWeeks,
    categoryBreakdown,
    suggestions,
  };
}

async function listAcademicEvents(userId) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('academic_events')
    .select('*')
    .eq('user_id', userId)
    .order('due_date', { ascending: true });

  if (error) {
    throw new AppError('Failed to fetch academic events', 500, 'DB_ERROR');
  }
  return data || [];
}

async function createAcademicEvent(userId, payload) {
  const supabase = getSupabaseClient();
  const isCompleted = Boolean(payload.completed) || payload.progress === 100;

  const { data, error } = await supabase
    .from('academic_events')
    .insert({
      user_id: userId,
      title: payload.title,
      category: payload.category,
      due_date: new Date(payload.dueDate).toISOString(),
      priority: payload.priority || 'medium',
      estimated_hours: payload.estimatedHours ?? 2,
      progress: isCompleted ? 100 : payload.progress ?? 0,
      completed: isCompleted,
      completed_at: isCompleted ? new Date().toISOString() : null,
      notes: payload.notes || null,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new AppError('Failed to create academic event', 500, 'DB_ERROR');
  }
  return data;
}

async function updateAcademicEvent(userId, eventId, updates) {
  const supabase = getSupabaseClient();
  const payload = {};
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.dueDate !== undefined) payload.due_date = new Date(updates.dueDate).toISOString();
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.estimatedHours !== undefined) payload.estimated_hours = updates.estimatedHours;
  if (updates.progress !== undefined) payload.progress = updates.progress;
  if (updates.notes !== undefined) payload.notes = updates.notes;

  if (updates.completed !== undefined) {
    payload.completed = updates.completed;
    payload.completed_at = updates.completed ? new Date().toISOString() : null;
    if (updates.completed && updates.progress === undefined) {
      payload.progress = 100;
    }
  } else if (updates.progress === 100) {
    payload.completed = true;
    payload.completed_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('academic_events')
    .update(payload)
    .eq('id', eventId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new AppError('Academic event not found', 404, 'NOT_FOUND');
  }
  return data;
}

async function deleteAcademicEvent(userId, eventId) {
  const supabase = getSupabaseClient();
  const { error, count } = await supabase
    .from('academic_events')
    .delete({ count: 'exact' })
    .eq('id', eventId)
    .eq('user_id', userId);

  if (error) {
    throw new AppError('Failed to delete academic event', 500, 'DB_ERROR');
  }
  if (!count) {
    throw new AppError('Academic event not found', 404, 'NOT_FOUND');
  }
  return { deleted: true };
}

async function getAcademicWorkloadAnalysis(userId) {
  const events = await listAcademicEvents(userId);
  return {
    events,
    analysis: analyzeAcademicWorkload(events),
  };
}

module.exports = {
  analyzeAcademicWorkload,
  listAcademicEvents,
  createAcademicEvent,
  updateAcademicEvent,
  deleteAcademicEvent,
  getAcademicWorkloadAnalysis,
};

