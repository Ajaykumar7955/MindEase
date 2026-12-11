import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Smile,
  Activity,
  Zap,
  Moon,
  PlusCircle,
  GraduationCap,
  Sliders,
  Trophy,
  ArrowRight,
  Edit3,
  AlertCircle,
  CalendarClock,
} from 'lucide-react';
import { wellnessApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';
import LoadingState from '../components/common/LoadingState';

export default function DashboardPage() {
  const { openCheckIn, refreshTick } = useOutletContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await wellnessApi.getDashboard();
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshTick]);

  if (loading) return <LoadingState message="Loading your personal wellness dashboard..." />;

  if (error) {
    return (
      <div className="me-card p-6 border-rose-200 bg-rose-50/50 text-rose-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
        <button onClick={loadDashboard} className="me-btn-secondary text-xs">
          Retry
        </button>
      </div>
    );
  }

  const { user, analytics, forecast, academic, challenges } = data;
  const latest = analytics?.latestCheckin;
  const baseline = analytics?.baseline;
  const recentSeries = (analytics?.series || []).slice(-14);

  const metricCards = [
    {
      label: 'Current Mood',
      value: latest ? `${latest.mood}/5` : '—',
      sub: baseline ? `Baseline ${baseline.mood}/5` : 'Log check-in',
      icon: Smile,
      tone: 'bg-lavender-100 text-royal-700',
    },
    {
      label: 'Stress Level',
      value: latest ? `${latest.stress}/5` : '—',
      sub: baseline ? `Baseline ${baseline.stress}/5` : 'Log check-in',
      icon: Activity,
      tone: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Energy Level',
      value: latest ? `${latest.energy}/5` : '—',
      sub: baseline ? `Baseline ${baseline.energy}/5` : 'Log check-in',
      icon: Zap,
      tone: 'bg-skycalm-100 text-skycalm-600',
    },
    {
      label: 'Sleep Duration',
      value: latest ? `${latest.sleep_hours}h` : '—',
      sub: baseline ? `Avg ${baseline.sleepHours}h` : 'Log check-in',
      icon: Moon,
      tone: 'bg-indigo-50 text-indigo-600',
    },
  ];

  const patternBadgeColor =
    forecast?.patternLevel === 'elevated'
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : forecast?.patternLevel === 'moderate'
      ? 'bg-skycalm-100 text-skycalm-700 border-skycalm-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Welcome Banner + Quick Actions */}
      <div className="rounded-3xl bg-gradient-to-r from-royal-800 via-royal-700 to-skycalm-600 p-6 sm:p-7 text-white shadow-soft">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-lavender-200">
              {user?.full_name ? `Hi, ${user.full_name.split(' ')[0]}` : 'MindEase Workspace'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">
              Welcome back! Let&apos;s understand your wellness today.
            </h1>
            <p className="text-sm text-lavender-100/90 mt-1.5 max-w-2xl">
              {analytics?.hasData
                ? `You have ${analytics.totalCheckins} personal check-in(s) recorded. ${forecast?.dataSufficiencyMessage || ''}`
                : 'Start by recording your first daily check-in or adding upcoming academic deadlines.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => openCheckIn(latest || null)}
              className="inline-flex items-center gap-2 rounded-xl bg-white text-royal-800 px-4 py-2.5 text-sm font-semibold hover:bg-lavender-50 transition-all shadow-sm"
            >
              {latest ? <Edit3 className="h-4 w-4" /> : <PlusCircle className="h-4 w-4" />}
              {latest ? 'Edit Latest Check-In' : 'Record Mood'}
            </button>
            <Link
              to="/academic"
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur text-white border border-white/25 px-3.5 py-2.5 text-sm font-semibold hover:bg-white/25 transition-all"
            >
              <GraduationCap className="h-4 w-4" />
              Add Event
            </Link>
            <Link
              to="/digital-twin"
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur text-white border border-white/25 px-3.5 py-2.5 text-sm font-semibold hover:bg-white/25 transition-all"
            >
              <Sliders className="h-4 w-4" />
              Digital Twin
            </Link>
            <Link
              to="/forecast"
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur text-white border border-white/25 px-3.5 py-2.5 text-sm font-semibold hover:bg-white/25 transition-all"
            >
              <Activity className="h-4 w-4" />
              View Insights
            </Link>
          </div>
        </div>
      </div>

      {/* Wellness Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="me-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{card.label}</span>
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${card.tone}`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-3">{card.value}</p>
              <p className="text-xs text-slate-500 mt-1">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Intelligence Section + Trend Chart */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 me-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Mood, Stress &amp; Sleep Rhythm</h2>
              <p className="text-xs text-slate-500">Your recent check-ins vs personal baseline</p>
            </div>
            <Link
              to="/forecast"
              className="text-xs font-semibold text-royal-700 hover:underline inline-flex items-center gap-1"
            >
              Full Forecast <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentSeries.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={recentSeries}>
                  <defs>
                    <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6D28D9" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#6D28D9" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="stressGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #DDD6FE',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="mood"
                    name="Mood (1-5)"
                    stroke="#6D28D9"
                    strokeWidth={2}
                    fill="url(#moodGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="stress"
                    name="Stress (1-5)"
                    stroke="#F43F5E"
                    strokeWidth={2}
                    fillOpacity={0}
                  />
                  <Area
                    type="monotone"
                    dataKey="sleepHours"
                    name="Sleep (hrs)"
                    stroke="#0284C7"
                    strokeWidth={2}
                    fill="url(#stressGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center bg-lavender-50/70 rounded-2xl border border-dashed border-lavender-300 p-6">
              <Activity className="h-8 w-8 text-royal-700 mb-2" />
              <p className="text-sm font-semibold text-slate-800">No trend data yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Log your first daily check-in to start visualizing mood, stress, and sleep patterns.
              </p>
              <button onClick={() => openCheckIn(null)} className="me-btn-primary mt-4 text-xs">
                Log Today&apos;s Check-In
              </button>
            </div>
          )}
        </div>

        {/* Early Stress Indicators & Detected Patterns */}
        <div className="lg:col-span-5 me-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-bold text-slate-900">Early Pattern Intelligence</h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${patternBadgeColor}`}
              >
                {forecast?.patternLevel || 'steady'}
              </span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">{forecast?.summary}</p>

            <div className="mt-4 space-y-2.5">
              {(forecast?.detectedPatterns || []).slice(0, 3).map((pat) => (
                <div
                  key={pat.id}
                  className="rounded-xl bg-lavender-50/90 border border-lavender-200/80 p-3"
                >
                  <p className="text-xs font-bold text-royal-800">{pat.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{pat.detail}</p>
                </div>
              ))}
              {(!forecast?.detectedPatterns || forecast.detectedPatterns.length === 0) && (
                <div className="rounded-xl bg-skycalm-50 border border-skycalm-100 p-3.5 text-xs text-slate-600">
                  No unusual stress combinations detected right now. Keep logging daily check-ins
                  to sharpen your personal baseline.
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-lavender-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">{forecast?.confidence?.label}</span>
            <Link to="/forecast" className="font-semibold text-royal-700 hover:underline">
              Explore Explainability →
            </Link>
          </div>
        </div>
      </div>

      {/* Academic Overview + Active Challenges */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Academic Overview */}
        <div className="me-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarClock className="h-4.5 w-4.5 text-royal-700" />
                Upcoming Deadlines
              </h2>
              <Link to="/academic" className="text-xs font-semibold text-royal-700 hover:underline">
                Manage
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-4">
              <div className="rounded-xl bg-lavender-50 p-3">
                <p className="text-[11px] text-slate-500">Next 7 Days</p>
                <p className="text-lg font-bold text-slate-900">
                  {academic?.summary?.upcoming7DaysCount ?? 0} tasks
                </p>
              </div>
              <div className="rounded-xl bg-skycalm-50 p-3">
                <p className="text-[11px] text-slate-500">Est. Hours (7d)</p>
                <p className="text-lg font-bold text-slate-900">
                  {academic?.summary?.hoursNext7Days ?? 0}h
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {(academic?.upcomingDeadlines || []).slice(0, 3).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-xl border border-lavender-100 p-2.5"
                >
                  <div className="min-w-0 pr-2">
                    <p className="text-xs font-semibold text-slate-800 truncate">{ev.title}</p>
                    <p className="text-[11px] text-slate-500">
                      Due {String(ev.due_date).slice(0, 10)} • {ev.estimated_hours}h
                    </p>
                  </div>
                  <span className="rounded-full bg-lavender-100 text-royal-800 px-2 py-0.5 text-[10px] font-semibold uppercase">
                    {ev.priority}
                  </span>
                </div>
              ))}
              {(!academic?.upcomingDeadlines || academic.upcomingDeadlines.length === 0) && (
                <p className="text-xs text-slate-500 py-3">
                  No upcoming academic deadlines added yet.
                </p>
              )}
            </div>
          </div>

          {academic?.suggestions?.[0] && (
            <p className="mt-4 pt-3 border-t border-lavender-100 text-xs text-slate-600">
              {academic.suggestions[0]}
            </p>
          )}
        </div>

        {/* Active Challenges & Badges */}
        <div className="me-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Trophy className="h-4.5 w-4.5 text-royal-700" />
                Wellness Challenges
              </h2>
              <Link
                to="/challenges"
                className="text-xs font-semibold text-royal-700 hover:underline"
              >
                Open Engine
              </Link>
            </div>

            {challenges?.active?.length > 0 ? (
              <div className="space-y-3">
                {challenges.active.slice(0, 2).map((uc) => {
                  const pct = Math.round((uc.progress_count / uc.target_count) * 100);
                  return (
                    <div key={uc.id} className="rounded-xl border border-lavender-100 p-3">
                      <p className="text-xs font-bold text-slate-900">
                        {uc.wellness_challenges?.title}
                      </p>
                      <div className="mt-2 h-2 w-full rounded-full bg-lavender-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-royal-700 to-skycalm-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {uc.progress_count}/{uc.target_count} completed
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl bg-lavender-50/70 p-4 text-xs text-slate-600">
                No active challenge right now. Pick a gentle 5–15 minute habit whenever you feel
                ready.
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-lavender-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Achievements earned: <strong>{challenges?.badges?.earnedBadges?.length || 0}</strong>
            </span>
            <Link to="/challenges" className="font-semibold text-royal-700 hover:underline">
              Browse →
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

