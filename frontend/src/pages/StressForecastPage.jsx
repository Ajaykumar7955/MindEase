import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Activity,
  Info,
  ShieldAlert,
  TrendingUp,
  Edit3,
  PlusCircle,
} from 'lucide-react';
import { forecastApi, wellnessApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';
import LoadingState from '../components/common/LoadingState';
import EmptyState from '../components/common/EmptyState';

export default function StressForecastPage() {
  const { openCheckIn, refreshTick } = useOutletContext();
  const [forecast, setForecast] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [checkins, setCheckins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [fRes, aRes, cRes] = await Promise.all([
        forecastApi.getForecast(),
        wellnessApi.getAnalytics(),
        wellnessApi.getCheckins({ limit: 30 }),
      ]);
      setForecast(fRes.data);
      setAnalytics(aRes.data);
      setCheckins(cRes.data.checkins || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  if (loading) return <LoadingState message="Analyzing your personal wellness patterns..." />;
  if (error) {
    return (
      <div className="me-card p-6 text-rose-700 bg-rose-50 border-rose-200">
        {error}
      </div>
    );
  }

  if (!analytics?.hasData) {
    return (
      <EmptyState
        icon={Activity}
        title="No check-ins recorded yet"
        description="Log your daily mood, stress, energy, and sleep to establish your personal baseline and unlock early stress pattern forecasting."
        action={
          <button onClick={() => openCheckIn(null)} className="me-btn-primary">
            <PlusCircle className="h-4 w-4" />
            Record First Check-In
          </button>
        }
      />
    );
  }

  const series = analytics.series || [];
  const baselineComparison = [
    { metric: 'Mood', baseline: analytics.baseline.mood, recent: analytics.recent7d.mood },
    { metric: 'Stress', baseline: analytics.baseline.stress, recent: analytics.recent7d.stress },
    { metric: 'Energy', baseline: analytics.baseline.energy, recent: analytics.recent7d.energy },
    {
      metric: 'Sleep (h)',
      baseline: analytics.baseline.sleepHours,
      recent: analytics.recent7d.sleepHours,
    },
  ];

  const confColor =
    forecast.confidence.level === 'high'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : forecast.confidence.level === 'moderate'
      ? 'bg-skycalm-100 text-skycalm-700 border-skycalm-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header & Confidence */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Early Stress Pattern Forecasting</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Personal baseline comparisons, trend detection, and explainable short-term estimates.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${confColor}`}>
            {forecast.confidence.label} ({forecast.confidence.score}%)
          </span>
          <button onClick={() => openCheckIn(null)} className="me-btn-primary text-xs">
            <PlusCircle className="h-4 w-4" /> Log Check-In
          </button>
        </div>
      </div>

      {/* Data Sufficiency & Pattern Summary */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 me-card p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-royal-700">
                Pattern Assessment
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5 capitalize">
                Current Pattern Signal: {forecast.patternLevel}
              </h2>
            </div>
            <span className="rounded-xl bg-lavender-100 px-3 py-1 text-xs font-semibold text-royal-800">
              {analytics.totalCheckins} check-ins
            </span>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{forecast.summary}</p>

          <div className="rounded-xl bg-skycalm-50 border border-skycalm-100 p-3.5 flex items-start gap-2.5">
            <Info className="h-4 w-4 text-skycalm-600 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-700">{forecast.dataSufficiencyMessage}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
              Why These Insights Appeared (Explainability)
            </h3>
            <ul className="space-y-1.5">
              {forecast.explanations.map((exp, idx) => (
                <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-royal-700 mt-2 shrink-0" />
                  <span>{exp}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Detected Pattern Cards */}
        <div className="lg:col-span-5 me-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-4.5 w-4.5 text-royal-700" />
            Detected Pattern Combinations
          </h2>
          {forecast.detectedPatterns.length > 0 ? (
            forecast.detectedPatterns.map((pat) => (
              <div
                key={pat.id}
                className={`rounded-xl border p-3.5 ${
                  pat.severity === 'elevated'
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-lavender-50/70 border-lavender-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-900">{pat.title}</p>
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-white text-slate-700">
                    {pat.severity}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{pat.detail}</p>
              </div>
            ))
          ) : (
            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-4 text-xs text-emerald-800">
              No elevated stress-trigger combinations detected right now. Your recent metrics stay
              close to your personal baseline.
            </div>
          )}

          {forecast.anomalies?.length > 0 && (
            <div className="pt-2 border-t border-lavender-100">
              <p className="text-xs font-semibold text-slate-500 mb-1.5">Unusual Recent Shifts</p>
              {forecast.anomalies.map((a, i) => (
                <p key={i} className="text-xs text-slate-600 mb-1">
                  • {a.message}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Short-Term Forecast Chart + Baseline Comparison */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 me-card p-6">
          <h2 className="text-base font-bold text-slate-900">5-Day Cautious Pattern Forecast</h2>
          <p className="text-xs text-slate-500 mb-4">
            Projected stress &amp; energy trajectory vs your personal baseline (1–5 scale)
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecast.forecastSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis domain={[1, 5]} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="upperBound"
                  name="Upper Estimate"
                  stroke="#FDA4AF"
                  fill="#FFE4E6"
                  fillOpacity={0.35}
                />
                <Line
                  type="monotone"
                  dataKey="projectedStress"
                  name="Projected Stress"
                  stroke="#E11D48"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="baselineStress"
                  name="Baseline Stress"
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="projectedEnergy"
                  name="Projected Energy"
                  stroke="#0284C7"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 me-card p-6">
          <h2 className="text-base font-bold text-slate-900">Baseline vs Recent 7 Days</h2>
          <p className="text-xs text-slate-500 mb-4">Personal average comparison across metrics</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={baselineComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" />
                <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="baseline" name="Personal Baseline" fill="#C4B5FD" radius={[6, 6, 0, 0]} />
                <Bar dataKey="recent" name="Recent 7d" fill="#5B21B6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Individual Trend Charts: Stress/Mood/Energy & Sleep */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="me-card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-1">Mood, Stress &amp; Energy Trends</h2>
          <p className="text-xs text-slate-500 mb-4">Chronological self-reported 1–5 ratings</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[1, 5]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="mood" name="Mood" stroke="#6D28D9" strokeWidth={2} />
                <Line type="monotone" dataKey="stress" name="Stress" stroke="#F43F5E" strokeWidth={2} />
                <Line type="monotone" dataKey="energy" name="Energy" stroke="#0EA5E9" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="me-card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-1">Sleep Duration Trend</h2>
          <p className="text-xs text-slate-500 mb-4">Hours slept compared to your personal baseline</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[0, 12]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="sleepHours"
                  name="Sleep (hrs)"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="baselineSleep"
                  name="Personal Avg"
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Editable Check-In History */}
      <div className="me-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Check-In Records</h2>
            <p className="text-xs text-slate-500">Edit any check-in to refine your data</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-lavender-100 text-xs uppercase text-slate-500">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Mood</th>
                <th className="py-2.5 pr-4">Stress</th>
                <th className="py-2.5 pr-4">Energy</th>
                <th className="py-2.5 pr-4">Sleep</th>
                <th className="py-2.5 pr-4">Triggers</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lavender-100/80">
              {checkins.slice(0, 10).map((c) => (
                <tr key={c.id} className="hover:bg-lavender-50/50">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{c.checkin_date}</td>
                  <td className="py-2.5 pr-4">{c.mood}/5</td>
                  <td className="py-2.5 pr-4">{c.stress}/5</td>
                  <td className="py-2.5 pr-4">{c.energy}/5</td>
                  <td className="py-2.5 pr-4">{c.sleep_hours}h</td>
                  <td className="py-2.5 pr-4 text-xs text-slate-500">
                    {(c.stress_triggers || []).join(', ') || '—'}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => openCheckIn(c)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-royal-700 hover:underline"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Non-diagnostic Disclaimer */}
      <div className="rounded-2xl bg-white border border-lavender-200 p-4 flex items-start gap-3 text-xs text-slate-500">
        <ShieldAlert className="h-4.5 w-4.5 text-royal-700 shrink-0 mt-0.5" />
        <p>{forecast.disclaimer}</p>
      </div>
    </motion.div>
  );
}

