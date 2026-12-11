import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Trophy,
  Award,
  CheckCircle2,
  Play,
  SkipForward,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { challengesApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingState from '../components/common/LoadingState';

const CATEGORY_LABELS = {
  sleep_improvement: 'Sleep Improvement',
  physical_activity: 'Physical Activity',
  relaxation: 'Relaxation',
  mindfulness: 'Mindfulness',
  digital_wellness: 'Digital Wellness',
  social_connection: 'Social Connection',
  study_life_balance: 'Study-Life Balance',
};

export default function ChallengesPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | daily | weekly | personalized
  const [reflectionNotes, setReflectionNotes] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await challengesApi.getOverview();
      setData(res.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStart = async (challengeId) => {
    try {
      await challengesApi.start(challengeId);
      showToast('Challenge added! Take it gently at your own pace.', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleProgress = async (userChallengeId, payload, msg) => {
    try {
      await challengesApi.updateProgress(userChallengeId, payload);
      showToast(msg, 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleFeedback = async (userChallengeId, helpful) => {
    try {
      await challengesApi.submitFeedback(userChallengeId, {
        helpful,
        reflectionNote: reflectionNotes[userChallengeId] || null,
      });
      showToast('Thank you for sharing your reflection!', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingState message="Loading your wellness challenges..." />;

  const activeIds = new Set((data?.activeChallenges || []).map((a) => a.challenge_id));
  const catalogList =
    filter === 'daily'
      ? data?.dailyChallenges || []
      : filter === 'weekly'
      ? data?.weeklyChallenges || []
      : filter === 'personalized'
      ? data?.personalizedChallenges || []
      : data?.catalog || [];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="me-card p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 text-royal-800 px-3 py-1 text-xs font-semibold mb-1.5">
            <Trophy className="h-3.5 w-3.5" />
            Real-Life Wellness Challenge Engine
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Gentle Daily &amp; Weekly Challenges</h1>
          <p className="text-sm text-slate-500 mt-1">{data?.encouragement}</p>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-lavender-100 to-skycalm-100 px-5 py-3.5 text-center shrink-0">
          <p className="text-xs font-semibold text-royal-800">Completed Practices</p>
          <p className="text-2xl font-bold text-slate-900">{data?.badges?.totalCompleted ?? 0}</p>
        </div>
      </div>

      {/* Active Challenges */}
      {data?.activeChallenges?.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">In Progress</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {data.activeChallenges.map((uc) => {
              const ch = uc.wellness_challenges;
              const pct = Math.round((uc.progress_count / uc.target_count) * 100);
              return (
                <div key={uc.id} className="me-card p-5 border-royal-600/30 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-lavender-100 text-royal-800 px-2.5 py-0.5 text-[10px] font-semibold uppercase">
                        {ch?.frequency} • {CATEGORY_LABELS[ch?.category] || ch?.category}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 mt-2">{ch?.title}</h3>
                    </div>
                    <span className="text-xs font-bold text-royal-700">
                      {uc.progress_count}/{uc.target_count}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">{ch?.gentle_tip || ch?.description}</p>

                  <div className="h-2 w-full rounded-full bg-lavender-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-royal-700 to-skycalm-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() =>
                        handleProgress(
                          uc.id,
                          { increment: 1 },
                          uc.progress_count + 1 >= uc.target_count
                            ? 'Challenge completed! Great care step.'
                            : 'Progress logged!'
                        )
                      }
                      className="me-btn-primary py-1.5 px-3.5 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {uc.target_count === 1 ? 'Complete Today' : 'Log +1 Progress'}
                    </button>

                    <button
                      onClick={() =>
                        handleProgress(
                          uc.id,
                          { status: 'skipped' },
                          'Challenge skipped — no penalties, rest when you need to.'
                        )
                      }
                      className="me-btn-secondary py-1.5 px-3 text-xs"
                    >
                      <SkipForward className="h-3.5 w-3.5" /> Skip Gently
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Achievement Badges */}
      <div className="me-card p-6">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
          <Award className="h-5 w-5 text-royal-700" />
          Achievement Badges
        </h2>
        {data?.badges?.earnedBadges?.length > 0 ? (
          <div className="flex flex-wrap gap-3">
            {data.badges.earnedBadges.map((b, i) => (
              <div
                key={`${b.name}-${i}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-lavender-100 to-skycalm-50 border border-lavender-200 px-3.5 py-2"
              >
                <Sparkles className="h-4 w-4 text-royal-700" />
                <div>
                  <p className="text-xs font-bold text-slate-900">{b.name}</p>
                  {b.description && <p className="text-[10px] text-slate-500">{b.description}</p>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Complete any daily or weekly challenge to unlock your first encouraging badge.
          </p>
        )}
      </div>

      {/* Browse Challenge Catalog */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">Explore Wellness Challenges</h2>
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: 'All' },
              { key: 'personalized', label: 'Personalized for You' },
              { key: 'daily', label: 'Daily' },
              { key: 'weekly', label: 'Weekly' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                  filter === tab.key
                    ? 'bg-royal-700 text-white border-royal-700'
                    : 'bg-white text-slate-600 border-lavender-200 hover:bg-lavender-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {catalogList.map((ch) => {
            const alreadyActive = activeIds.has(ch.id);
            return (
              <div key={ch.id} className="me-card p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-lavender-100 text-royal-800 px-2.5 py-0.5 text-[10px] font-semibold uppercase">
                      {ch.frequency}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      ~{ch.estimated_minutes} min
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 mt-2.5">{ch.title}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{ch.description}</p>

                  {ch.personalized && (
                    <div className="mt-2.5 rounded-xl bg-skycalm-50 border border-skycalm-100 p-2.5 text-[11px] text-skycalm-700 font-medium">
                      {ch.personalizedReason}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-lavender-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">
                    {CATEGORY_LABELS[ch.category] || ch.category}
                  </span>
                  <button
                    disabled={alreadyActive}
                    onClick={() => handleStart(ch.id)}
                    className="me-btn-primary py-1.5 px-3 text-xs"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {alreadyActive ? 'Active' : 'Start'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* History & Feedback */}
      <div className="me-card p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Challenge History &amp; Reflections</h2>
        {data?.history?.length > 0 ? (
          <div className="space-y-3">
            {data.history.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-lavender-100 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {item.wellness_challenges?.title}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        item.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  {item.reflection_note && (
                    <p className="text-xs text-slate-500 mt-1">Note: {item.reflection_note}</p>
                  )}
                </div>

                {item.helpful === null ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={reflectionNotes[item.id] || ''}
                      onChange={(e) =>
                        setReflectionNotes({ ...reflectionNotes, [item.id]: e.target.value })
                      }
                      placeholder="Quick reflection..."
                      className="me-input py-1.5 text-xs w-44"
                    />
                    <button
                      onClick={() => handleFeedback(item.id, true)}
                      className="me-btn-secondary py-1.5 px-2.5 text-xs"
                    >
                      <ThumbsUp className="h-3.5 w-3.5 text-emerald-600" /> Helpful
                    </button>
                    <button
                      onClick={() => handleFeedback(item.id, false)}
                      className="me-btn-secondary py-1.5 px-2.5 text-xs"
                    >
                      <ThumbsDown className="h-3.5 w-3.5 text-rose-500" /> Not for me
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-slate-500">
                    Feedback: {item.helpful ? 'Helpful' : 'Not for me'}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">No completed or skipped challenges yet.</p>
        )}
      </div>
    </motion.div>
  );
}

