const PDFDocument = require('pdfkit');
const AppError = require('../utils/AppError');
const { getSupabaseClient } = require('../config/supabase');
const { comparePassword, hashPassword } = require('../utils/crypto');
const { computeAnalyticsFromCheckins } = require('./analyticsService');
const { sanitizeUser } = require('./authService');

const CATEGORY_TABLE_MAP = {
  checkins: 'wellness_checkins',
  journals: 'journal_entries',
  academic: 'academic_events',
  challenges: 'user_challenges',
  scenarios: 'wellness_scenarios',
};

async function collectAllUserData(userId) {
  const supabase = getSupabaseClient();

  const [
    profileRes,
    checkinsRes,
    journalsRes,
    academicRes,
    challengesRes,
    scenariosRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase
      .from('wellness_checkins')
      .select('*')
      .eq('user_id', userId)
      .order('checkin_date', { ascending: false }),
    supabase
      .from('journal_entries')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('academic_events')
      .select('*')
      .eq('user_id', userId)
      .order('due_date', { ascending: true }),
    supabase
      .from('user_challenges')
      .select('*, wellness_challenges(title, category, frequency)')
      .eq('user_id', userId)
      .order('started_at', { ascending: false }),
    supabase
      .from('wellness_scenarios')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  if (profileRes.error || !profileRes.data) {
    throw new AppError('Profile not found', 404, 'NOT_FOUND');
  }

  return {
    exportedAt: new Date().toISOString(),
    profile: sanitizeUser(profileRes.data),
    wellnessCheckins: checkinsRes.data || [],
    journalEntries: journalsRes.data || [],
    academicEvents: academicRes.data || [],
    challengeHistory: challengesRes.data || [],
    savedSimulations: scenariosRes.data || [],
  };
}

async function getPrivacyOverview(userId) {
  const bundle = await collectAllUserData(userId);
  return {
    categories: [
      {
        key: 'profile',
        label: 'Profile & Preferences',
        count: 1,
        description: 'Your name, academic context, verified email, and notification preferences.',
      },
      {
        key: 'checkins',
        label: 'Wellness Check-ins',
        count: bundle.wellnessCheckins.length,
        description: 'Daily mood, stress, energy, sleep duration, and trigger records.',
      },
      {
        key: 'journals',
        label: 'Journal Records',
        count: bundle.journalEntries.length,
        description: 'Personal reflections and optional notes attached to check-ins.',
      },
      {
        key: 'academic',
        label: 'Academic Events',
        count: bundle.academicEvents.length,
        description: 'Exams, assignments, projects, interviews, and workload estimates.',
      },
      {
        key: 'challenges',
        label: 'Challenge History',
        count: bundle.challengeHistory.length,
        description: 'Active, completed, paused, or skipped wellness challenges and reflections.',
      },
      {
        key: 'scenarios',
        label: 'Saved Digital Twin Simulations',
        count: bundle.savedSimulations.length,
        description: 'Saved hypothetical habit scenarios and comparative projections.',
      },
    ],
    records: {
      checkins: bundle.wellnessCheckins,
      journals: bundle.journalEntries,
      academic: bundle.academicEvents,
      challenges: bundle.challengeHistory,
      scenarios: bundle.savedSimulations,
    },
    dataUsageExplanation: [
      'Your wellness check-ins and academic deadlines are stored exclusively in your isolated Supabase PostgreSQL records protected by Row Level Security.',
      'Pattern forecasting and Digital Twin simulations run directly on your own historical records using transparent statistical math.',
      'MindEase never sells, advertises against, or shares your personal wellness records with third parties, universities, or employers.',
      'You can export your complete history in JSON, CSV, or PDF format, delete individual entries, wipe all wellness data, or permanently delete your account at any time.',
    ],
  };
}

function escapeCsv(val) {
  if (val === null || val === undefined) return '';
  const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function generateCsvExport(userId) {
  const bundle = await collectAllUserData(userId);
  const lines = [];

  lines.push('SECTION,ID,DATE_OR_DUE,PRIMARY_LABEL,METRIC_1,METRIC_2,METRIC_3,METRIC_4,NOTES_OR_DETAILS');

  for (const c of bundle.wellnessCheckins) {
    lines.push(
      [
        'WELLNESS_CHECKIN',
        c.id,
        c.checkin_date,
        `Mood ${c.mood}/5`,
        `Stress ${c.stress}/5`,
        `Energy ${c.energy}/5`,
        `Sleep ${c.sleep_hours}h`,
        `Load ${c.academic_load}/5`,
        c.note || (c.stress_triggers || []).join('; '),
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  for (const j of bundle.journalEntries) {
    lines.push(
      [
        'JOURNAL_ENTRY',
        j.id,
        j.created_at,
        j.title || 'Reflection',
        j.mood_snapshot ? `Mood ${j.mood_snapshot}/5` : '',
        (j.tags || []).join('; '),
        '',
        '',
        j.content,
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  for (const a of bundle.academicEvents) {
    lines.push(
      [
        'ACADEMIC_EVENT',
        a.id,
        a.due_date,
        a.title,
        a.category,
        a.priority,
        `${a.estimated_hours}h`,
        a.completed ? 'Completed' : `${a.progress}%`,
        a.notes || '',
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  for (const ch of bundle.challengeHistory) {
    lines.push(
      [
        'CHALLENGE',
        ch.id,
        ch.started_at,
        ch.wellness_challenges?.title || ch.challenge_id,
        ch.status,
        `${ch.progress_count}/${ch.target_count}`,
        ch.helpful === null ? '' : ch.helpful ? 'Helpful' : 'Not helpful',
        '',
        ch.reflection_note || '',
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  for (const s of bundle.savedSimulations) {
    lines.push(
      [
        'DIGITAL_TWIN_SCENARIO',
        s.id,
        s.created_at,
        s.name,
        `Sleep ${s.inputs?.sleepHours}h`,
        `Study ${s.inputs?.studyHours}h`,
        `Proj Mood ${s.projected_outcomes?.projectedMood}`,
        `Proj Stress ${s.projected_outcomes?.projectedStress}`,
        s.description || '',
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  return lines.join('\n');
}

async function generatePdfReportBuffer(userId) {
  const bundle = await collectAllUserData(userId);
  const analytics = computeAnalyticsFromCheckins(bundle.wellnessCheckins);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc
      .fontSize(20)
      .fillColor('#4C1D95')
      .text('MindEase Personal Wellness Report', { align: 'left' });
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#64748B')
      .text(`Generated for ${bundle.profile.full_name} (${bundle.profile.email}) on ${new Date().toUTCString()}`);
    doc.moveDown(1);

    doc.fontSize(13).fillColor('#1E1B4B').text('1. Personal Wellness Summary');
    doc.moveDown(0.4);
    if (analytics.hasData) {
      doc
        .fontSize(10)
        .fillColor('#334155')
        .text(`Total Check-ins Recorded: ${analytics.totalCheckins}`)
        .text(`Baseline Mood: ${analytics.baseline.mood}/5`)
        .text(`Baseline Stress: ${analytics.baseline.stress}/5`)
        .text(`Baseline Energy: ${analytics.baseline.energy}/5`)
        .text(`Average Sleep Duration: ${analytics.baseline.sleepHours} hours`);
    } else {
      doc.fontSize(10).fillColor('#334155').text('No wellness check-ins recorded yet.');
    }
    doc.moveDown(1);

    doc.fontSize(13).fillColor('#1E1B4B').text('2. Recent Wellness Check-ins (Last 10)');
    doc.moveDown(0.4);
    const recentCheckins = bundle.wellnessCheckins.slice(0, 10);
    if (recentCheckins.length === 0) {
      doc.fontSize(10).fillColor('#64748B').text('No check-ins recorded.');
    } else {
      for (const c of recentCheckins) {
        doc
          .fontSize(9.5)
          .fillColor('#1E293B')
          .text(
            `${c.checkin_date}  |  Mood: ${c.mood}/5  |  Stress: ${c.stress}/5  |  Energy: ${c.energy}/5  |  Sleep: ${c.sleep_hours}h`
          );
        if (c.note) {
          doc.fontSize(9).fillColor('#475569').text(`   Note: ${c.note}`);
        }
      }
    }
    doc.moveDown(1);

    doc.fontSize(13).fillColor('#1E1B4B').text('3. Academic Events Overview');
    doc.moveDown(0.4);
    const recentEvents = bundle.academicEvents.slice(0, 12);
    if (recentEvents.length === 0) {
      doc.fontSize(10).fillColor('#64748B').text('No academic events recorded.');
    } else {
      for (const ev of recentEvents) {
        doc
          .fontSize(9.5)
          .fillColor('#1E293B')
          .text(
            `${String(ev.due_date).slice(0, 10)}  |  ${ev.title} (${ev.category})  |  Priority: ${ev.priority}  |  ${
              ev.completed ? 'Completed' : `${ev.progress}%`
            }`
          );
      }
    }
    doc.moveDown(1);

    doc.fontSize(13).fillColor('#1E1B4B').text('4. Saved Digital Twin Scenarios & Challenges');
    doc.moveDown(0.4);
    doc
      .fontSize(10)
      .fillColor('#334155')
      .text(`Saved Digital Twin Scenarios: ${bundle.savedSimulations.length}`)
      .text(`Wellness Challenges Logged: ${bundle.challengeHistory.length}`)
      .text(`Journal Reflections: ${bundle.journalEntries.length}`);
    doc.moveDown(1);

    doc
      .fontSize(8.5)
      .fillColor('#64748B')
      .text(
        'Disclaimer: MindEase provides self-reflection and personal pattern intelligence for student well-being. It does not diagnose, treat, or predict medical or mental health conditions.'
      );

    doc.end();
  });
}

async function deleteIndividualRecord(userId, category, recordId) {
  const table = CATEGORY_TABLE_MAP[category];
  if (!table) {
    throw new AppError('Invalid data category', 400, 'INVALID_CATEGORY');
  }

  const supabase = getSupabaseClient();
  const { error, count } = await supabase
    .from(table)
    .delete({ count: 'exact' })
    .eq('id', recordId)
    .eq('user_id', userId);

  if (error) {
    throw new AppError('Failed to delete record', 500, 'DB_ERROR');
  }
  if (!count) {
    throw new AppError('Record not found', 404, 'NOT_FOUND');
  }
  return { deleted: true, category, id: recordId };
}

async function deleteAllWellnessData(userId) {
  const supabase = getSupabaseClient();
  const tables = [
    'journal_entries',
    'wellness_checkins',
    'academic_events',
    'user_challenges',
    'wellness_scenarios',
  ];

  for (const tbl of tables) {
    const { error } = await supabase.from(tbl).delete().eq('user_id', userId);
    if (error) {
      throw new AppError(`Failed to clear ${tbl}`, 500, 'DB_ERROR');
    }
  }

  return { cleared: true };
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const supabase = getSupabaseClient();
  const { data: user, error } = await supabase
    .from('profiles')
    .select('id, password_hash')
    .eq('id', userId)
    .single();

  if (error || !user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const matches = await comparePassword(currentPassword, user.password_hash);
  if (!matches) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }

  const newHash = await hashPassword(newPassword);
  const { error: updErr } = await supabase
    .from('profiles')
    .update({ password_hash: newHash })
    .eq('id', userId);

  if (updErr) {
    throw new AppError('Failed to update password', 500, 'DB_ERROR');
  }

  // Revoke existing refresh tokens
  await supabase
    .from('refresh_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('revoked_at', null);

  return { message: 'Password updated successfully' };
}

async function deleteAccount(userId, { password }) {
  const supabase = getSupabaseClient();
  const { data: user, error } = await supabase
    .from('profiles')
    .select('id, password_hash')
    .eq('id', userId)
    .single();

  if (error || !user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const matches = await comparePassword(password, user.password_hash);
  if (!matches) {
    throw new AppError('Password verification failed', 401, 'INVALID_PASSWORD');
  }

  const { error: delErr } = await supabase.from('profiles').delete().eq('id', userId);
  if (delErr) {
    throw new AppError('Failed to delete account', 500, 'DB_ERROR');
  }

  return { deletedAccount: true };
}

module.exports = {
  collectAllUserData,
  getPrivacyOverview,
  generateCsvExport,
  generatePdfReportBuffer,
  deleteIndividualRecord,
  deleteAllWellnessData,
  changePassword,
  deleteAccount,
};

