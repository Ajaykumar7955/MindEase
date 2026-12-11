const AppError = require('../utils/AppError');
const { getSupabaseClient } = require('../config/supabase');

async function upsertCheckin(userId, payload) {
  const supabase = getSupabaseClient();
  const checkinDate = payload.checkinDate || new Date().toISOString().slice(0, 10);

  const row = {
    user_id: userId,
    checkin_date: checkinDate,
    mood: payload.mood,
    stress: payload.stress,
    energy: payload.energy,
    sleep_hours: payload.sleepHours,
    academic_load: payload.academicLoad ?? 3,
    stress_triggers: payload.stressTriggers || [],
    note: payload.note ?? null,
  };

  const { data: checkin, error } = await supabase
    .from('wellness_checkins')
    .upsert(row, { onConflict: 'user_id,checkin_date' })
    .select('*')
    .single();

  if (error || !checkin) {
    throw new AppError('Failed to save wellness check-in', 500, 'DB_ERROR');
  }

  // If a journal note was provided, mirror or update a linked journal entry
  if (payload.note && payload.note.trim().length > 0) {
    const { data: existingJournal } = await supabase
      .from('journal_entries')
      .select('id')
      .eq('user_id', userId)
      .eq('checkin_id', checkin.id)
      .maybeSingle();

    if (existingJournal) {
      await supabase
        .from('journal_entries')
        .update({
          content: payload.note.trim(),
          tags: payload.stressTriggers || [],
          mood_snapshot: payload.mood,
        })
        .eq('id', existingJournal.id)
        .eq('user_id', userId);
    } else {
      await supabase.from('journal_entries').insert({
        user_id: userId,
        checkin_id: checkin.id,
        title: `Daily Reflection (${checkinDate})`,
        content: payload.note.trim(),
        tags: payload.stressTriggers || [],
        mood_snapshot: payload.mood,
      });
    }
  }

  return checkin;
}

async function listCheckins(userId, { limit = 60, fromDate, toDate } = {}) {
  const supabase = getSupabaseClient();
  let query = supabase
    .from('wellness_checkins')
    .select('*')
    .eq('user_id', userId)
    .order('checkin_date', { ascending: false })
    .limit(limit);

  if (fromDate) query = query.gte('checkin_date', fromDate);
  if (toDate) query = query.lte('checkin_date', toDate);

  const { data, error } = await query;
  if (error) {
    throw new AppError('Failed to load wellness check-ins', 500, 'DB_ERROR');
  }
  return data || [];
}

async function updateCheckin(userId, checkinId, updates) {
  const supabase = getSupabaseClient();
  const payload = {};
  if (updates.mood !== undefined) payload.mood = updates.mood;
  if (updates.stress !== undefined) payload.stress = updates.stress;
  if (updates.energy !== undefined) payload.energy = updates.energy;
  if (updates.sleepHours !== undefined) payload.sleep_hours = updates.sleepHours;
  if (updates.academicLoad !== undefined) payload.academic_load = updates.academicLoad;
  if (updates.stressTriggers !== undefined) payload.stress_triggers = updates.stressTriggers;
  if (updates.note !== undefined) payload.note = updates.note;

  const { data, error } = await supabase
    .from('wellness_checkins')
    .update(payload)
    .eq('id', checkinId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new AppError('Check-in not found or update failed', 404, 'NOT_FOUND');
  }

  if (updates.note !== undefined) {
    const { data: existingJournal } = await supabase
      .from('journal_entries')
      .select('id')
      .eq('user_id', userId)
      .eq('checkin_id', data.id)
      .maybeSingle();

    if (updates.note && updates.note.trim()) {
      if (existingJournal) {
        await supabase
          .from('journal_entries')
          .update({
            content: updates.note.trim(),
            mood_snapshot: data.mood,
            tags: data.stress_triggers || [],
          })
          .eq('id', existingJournal.id)
          .eq('user_id', userId);
      } else {
        await supabase.from('journal_entries').insert({
          user_id: userId,
          checkin_id: data.id,
          title: `Daily Reflection (${data.checkin_date})`,
          content: updates.note.trim(),
          tags: data.stress_triggers || [],
          mood_snapshot: data.mood,
        });
      }
    }
  }

  return data;
}

async function deleteCheckin(userId, checkinId) {
  const supabase = getSupabaseClient();
  const { error, count } = await supabase
    .from('wellness_checkins')
    .delete({ count: 'exact' })
    .eq('id', checkinId)
    .eq('user_id', userId);

  if (error) {
    throw new AppError('Failed to delete check-in', 500, 'DB_ERROR');
  }
  if (!count) {
    throw new AppError('Check-in not found', 404, 'NOT_FOUND');
  }
  return { deleted: true };
}

async function listJournals(userId, { limit = 50 } = {}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('journal_entries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new AppError('Failed to retrieve journal entries', 500, 'DB_ERROR');
  }
  return data || [];
}

async function createJournal(userId, payload) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('journal_entries')
    .insert({
      user_id: userId,
      title: payload.title || null,
      content: payload.content,
      tags: payload.tags || [],
      mood_snapshot: payload.moodSnapshot ?? null,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new AppError('Failed to save journal entry', 500, 'DB_ERROR');
  }
  return data;
}

module.exports = {
  upsertCheckin,
  listCheckins,
  updateCheckin,
  deleteCheckin,
  listJournals,
  createJournal,
};

