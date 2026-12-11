import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Sliders,
  RotateCcw,
  Save,
  Trash2,
  GitCompare,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { digitalTwinApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingState from '../components/common/LoadingState';

export default function DigitalTwinPage() {
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [inputs, setInputs] = useState({
    sleepHours: 7,
    studyHours: 5,
    breakFrequency: 1,
    physicalActivityMinutes: 20,
    academicWorkloadLevel: 5,
  });
  const [simulation, setSimulation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  const [scenarioName, setScenarioName] = useState('');
  const [scenarioDesc, setScenarioDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const [compareIds, setCompareIds] = useState([]);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await digitalTwinApi.getProfile();
      const data = res.data;
      setProfile(data);
      const base = data.baseline;
      const initialInputs = {
        sleepHours: base.sleepHours,
        studyHours: base.studyHours,
        breakFrequency: base.breakFrequency,
        physicalActivityMinutes: base.physicalActivityMinutes,
        academicWorkloadLevel: base.academicWorkloadLevel,
      };
      setInputs(initialInputs);
      const simRes = await digitalTwinApi.simulate(initialInputs);
      setSimulation(simRes.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const runLiveSimulation = async (nextInputs) => {
    setInputs(nextInputs);
    setSimulating(true);
    try {
      const res = await digitalTwinApi.simulate(nextInputs);
      setSimulation(res.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSimulating(false);
    }
  };

  const resetSimulation = () => {
    if (!profile?.baseline) return;
    const b = profile.baseline;
    runLiveSimulation({
      sleepHours: b.sleepHours,
      studyHours: b.studyHours,
      breakFrequency: b.breakFrequency,
      physicalActivityMinutes: b.physicalActivityMinutes,
      academicWorkloadLevel: b.academicWorkloadLevel,
    });
  };

  const applyPreset = (type) => {
    const b = profile.baseline;
    if (type === 'sleep_75') {
      runLiveSimulation({ ...inputs, sleepHours: 7.5 });
    } else if (type === 'study_minus_1') {
      runLiveSimulation({ ...inputs, studyHours: Math.max(1, Number(b.studyHours) - 1) });
    } else if (type === 'regular_breaks') {
      runLiveSimulation({ ...inputs, breakFrequency: 3, physicalActivityMinutes: 30 });
    }
  };

  const handleSaveScenario = async (e) => {
    e.preventDefault();
    if (!scenarioName.trim()) {
      showToast('Please enter a name for this scenario.', 'error');
      return;
    }
    setSaving(true);
    try {
      await digitalTwinApi.saveScenario({
        name: scenarioName.trim(),
        description: scenarioDesc.trim() || null,
        inputs,
      });
      showToast('Digital Twin scenario saved!', 'success');
      setScenarioName('');
      setScenarioDesc('');
      const res = await digitalTwinApi.getProfile();
      setProfile(res.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteScenario = async (id) => {
    try {
      await digitalTwinApi.deleteScenario(id);
      setCompareIds((prev) => prev.filter((x) => x !== id));
      const res = await digitalTwinApi.getProfile();
      setProfile(res.data);
      showToast('Scenario deleted.', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev.slice(-2), id]
    );
  };

  if (loading) return <LoadingState message="Initializing your Personal Wellness Digital Twin..." />;

  const baseline = profile?.baseline;
  const outcomes = simulation?.outcomes;
  const savedScenarios = profile?.savedScenarios || [];
  const comparedScenarios = savedScenarios.filter((s) => compareIds.includes(s.id));

  const comparisonChartData = [
    {
      metric: 'Mood (1-5)',
      Baseline: baseline.mood,
      Hypothetical: outcomes?.projectedMood ?? baseline.mood,
    },
    {
      metric: 'Stress (1-5)',
      Baseline: baseline.stress,
      Hypothetical: outcomes?.projectedStress ?? baseline.stress,
    },
    {
      metric: 'Energy (1-5)',
      Baseline: baseline.energy,
      Hypothetical: outcomes?.projectedEnergy ?? baseline.energy,
    },
  ];

  const formatDelta = (val, invertGood = false) => {
    if (!val) return '0.00';
    const sign = val > 0 ? '+' : '';
    const isGood = invertGood ? val < 0 : val > 0;
    return (
      <span className={isGood ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
        {sign}
        {val}
      </span>
    );
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 text-royal-800 px-3 py-1 text-xs font-semibold mb-1.5">
            <Sliders className="h-3.5 w-3.5" />
            Interactive Simulation Environment
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Personal Wellness Digital Twin</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Explore how hypothetical habit shifts relate to your recorded wellness baseline.
          </p>
        </div>

        <button onClick={resetSimulation} className="me-btn-secondary text-xs">
          <RotateCcw className="h-4 w-4" /> Reset to Current Baseline
        </button>
      </div>

      {/* Personal Profile Baseline Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="me-card p-4">
          <p className="text-[11px] font-semibold text-slate-500">Baseline Mood</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{baseline.mood}/5</p>
        </div>
        <div className="me-card p-4">
          <p className="text-[11px] font-semibold text-slate-500">Baseline Stress</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{baseline.stress}/5</p>
        </div>
        <div className="me-card p-4">
          <p className="text-[11px] font-semibold text-slate-500">Average Energy</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{baseline.energy}/5</p>
        </div>
        <div className="me-card p-4">
          <p className="text-[11px] font-semibold text-slate-500">Average Sleep</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{baseline.sleepHours}h</p>
        </div>
        <div className="me-card p-4 col-span-2 md:col-span-1">
          <p className="text-[11px] font-semibold text-slate-500">Data Basis</p>
          <p className="text-sm font-bold text-royal-700 mt-1.5">
            {baseline.hasRecordedData
              ? `${baseline.totalCheckins} check-ins`
              : 'Starter baseline'}
          </p>
        </div>
      </div>

      {/* Quick Scenario Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500 mr-1">Try &ldquo;What if&rdquo; scenarios:</span>
        <button
          onClick={() => applyPreset('sleep_75')}
          className="rounded-full bg-white border border-lavender-200 hover:bg-lavender-100 px-3.5 py-1.5 text-xs font-semibold text-royal-800 transition-colors"
        >
          Sleep 7.5h instead of {baseline.sleepHours}h
        </button>
        <button
          onClick={() => applyPreset('study_minus_1')}
          className="rounded-full bg-white border border-lavender-200 hover:bg-lavender-100 px-3.5 py-1.5 text-xs font-semibold text-royal-800 transition-colors"
        >
          Reduce study hours by 1h
        </button>
        <button
          onClick={() => applyPreset('regular_breaks')}
          className="rounded-full bg-white border border-lavender-200 hover:bg-lavender-100 px-3.5 py-1.5 text-xs font-semibold text-royal-800 transition-colors"
        >
          Take regular breaks + 30m walk
        </button>
      </div>

      {/* Sliders + Comparison Output */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: 5 Interactive Sliders */}
        <div className="lg:col-span-5 me-card p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900">Adjust Daily Habit Parameters</h2>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-700">1. Sleep Duration</span>
              <span className="text-royal-700">{inputs.sleepHours} hrs/night</span>
            </div>
            <input
              type="range"
              min="4"
              max="10"
              step="0.5"
              value={inputs.sleepHours}
              onChange={(e) => runLiveSimulation({ ...inputs, sleepHours: Number(e.target.value) })}
              className="w-full accent-royal-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-700">2. Daily Study Hours</span>
              <span className="text-royal-700">{inputs.studyHours} hrs/day</span>
            </div>
            <input
              type="range"
              min="1"
              max="14"
              step="0.5"
              value={inputs.studyHours}
              onChange={(e) => runLiveSimulation({ ...inputs, studyHours: Number(e.target.value) })}
              className="w-full accent-royal-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-700">3. Break Frequency</span>
              <span className="text-royal-700">{inputs.breakFrequency} breaks / 2h</span>
            </div>
            <input
              type="range"
              min="0"
              max="4"
              step="1"
              value={inputs.breakFrequency}
              onChange={(e) =>
                runLiveSimulation({ ...inputs, breakFrequency: Number(e.target.value) })
              }
              className="w-full accent-royal-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-700">4. Physical Activity</span>
              <span className="text-royal-700">{inputs.physicalActivityMinutes} mins/day</span>
            </div>
            <input
              type="range"
              min="0"
              max="90"
              step="5"
              value={inputs.physicalActivityMinutes}
              onChange={(e) =>
                runLiveSimulation({ ...inputs, physicalActivityMinutes: Number(e.target.value) })
              }
              className="w-full accent-royal-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-700">5. Academic Workload Intensity</span>
              <span className="text-royal-700">{inputs.academicWorkloadLevel} / 10</span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              step="1"
              value={inputs.academicWorkloadLevel}
              onChange={(e) =>
                runLiveSimulation({ ...inputs, academicWorkloadLevel: Number(e.target.value) })
              }
              className="w-full accent-royal-700"
            />
          </div>

          {/* Save Scenario Form */}
          <form onSubmit={handleSaveScenario} className="pt-4 border-t border-lavender-100 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Save This Scenario
            </p>
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Scenario name (e.g., Finals Week + 7.5h Sleep)"
              className="me-input text-xs"
            />
            <input
              type="text"
              value={scenarioDesc}
              onChange={(e) => setScenarioDesc(e.target.value)}
              placeholder="Optional note..."
              className="me-input text-xs"
            />
            <button type="submit" disabled={saving} className="w-full me-btn-primary text-xs">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Scenario'}
            </button>
          </form>
        </div>

        {/* Right: Projected Outcomes & Comparison Chart */}
        <div className="lg:col-span-7 space-y-6">
          <div className="me-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Current Pattern vs Hypothetical Scenario
                </h2>
                <p className="text-xs text-slate-500">
                  {simulating ? 'Recalculating...' : 'Live transparent statistical projection'}
                </p>
              </div>
              <div className="rounded-xl bg-lavender-100 px-3 py-1.5 text-xs font-bold text-royal-800">
                Balance Score: {outcomes?.projectedBalance}% (
                {outcomes?.deltas?.balance >= 0 ? `+${outcomes?.deltas?.balance}` : outcomes?.deltas?.balance}
                %)
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="rounded-2xl bg-lavender-50/70 border border-lavender-200/70 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Projected Mood</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{outcomes?.projectedMood}/5</p>
                <p className="text-xs mt-0.5">Delta: {formatDelta(outcomes?.deltas?.mood)}</p>
              </div>
              <div className="rounded-2xl bg-lavender-50/70 border border-lavender-200/70 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Projected Stress</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{outcomes?.projectedStress}/5</p>
                <p className="text-xs mt-0.5">Delta: {formatDelta(outcomes?.deltas?.stress, true)}</p>
              </div>
              <div className="rounded-2xl bg-lavender-50/70 border border-lavender-200/70 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Projected Energy</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{outcomes?.projectedEnergy}/5</p>
                <p className="text-xs mt-0.5">Delta: {formatDelta(outcomes?.deltas?.energy)}</p>
              </div>
            </div>

            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" />
                  <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis domain={[0, 5]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Baseline" fill="#C4B5FD" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Hypothetical" fill="#5B21B6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Factor Breakdown */}
          <div className="me-card p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-royal-700" />
              Transparent Factor Contributions
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-lavender-100 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Habit Factor</th>
                    <th className="py-2 pr-3">Mood Shift</th>
                    <th className="py-2 pr-3">Stress Shift</th>
                    <th className="py-2">Energy Shift</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-lavender-100/70">
                  {(outcomes?.factorContributions || []).map((row) => (
                    <tr key={row.factor}>
                      <td className="py-2 pr-3 font-medium text-slate-800">{row.factor}</td>
                      <td className="py-2 pr-3">{formatDelta(row.moodDelta)}</td>
                      <td className="py-2 pr-3">{formatDelta(row.stressDelta, true)}</td>
                      <td className="py-2">{formatDelta(row.energyDelta)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">
              Personal history weight in model: {outcomes?.methodology?.personalHistoryWeight}% (grows
              automatically as you log more check-ins).
            </p>
          </div>
        </div>
      </div>

      {/* Saved Scenarios & Multi-Scenario Comparison */}
      <div className="me-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Saved Scenarios</h2>
            <p className="text-xs text-slate-500">
              Select up to 3 saved scenarios to compare side-by-side or click Load to explore.
            </p>
          </div>
          {comparedScenarios.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-royal-700 bg-lavender-100 px-3 py-1 rounded-full">
              <GitCompare className="h-3.5 w-3.5" /> Comparing {comparedScenarios.length} scenarios
            </span>
          )}
        </div>

        {savedScenarios.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            No saved scenarios yet. Adjust the sliders above and save your first habit simulation.
          </p>
        ) : (
          <div className="grid md:grid-cols-3 gap-4">
            {savedScenarios.map((sc) => {
              const selected = compareIds.includes(sc.id);
              return (
                <div
                  key={sc.id}
                  className={`rounded-2xl border p-4 transition-all ${
                    selected ? 'border-royal-700 bg-lavender-50/70' : 'border-lavender-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{sc.name}</h3>
                      {sc.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{sc.description}</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteScenario(sc.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                      title="Delete scenario"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-lavender-50 p-2">
                      <p className="text-[10px] text-slate-500">Mood</p>
                      <p className="font-bold text-slate-900">{sc.projected_outcomes?.projectedMood}</p>
                    </div>
                    <div className="rounded-lg bg-lavender-50 p-2">
                      <p className="text-[10px] text-slate-500">Stress</p>
                      <p className="font-bold text-slate-900">{sc.projected_outcomes?.projectedStress}</p>
                    </div>
                    <div className="rounded-lg bg-lavender-50 p-2">
                      <p className="text-[10px] text-slate-500">Balance</p>
                      <p className="font-bold text-royal-700">
                        {sc.projected_outcomes?.projectedBalance}%
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => runLiveSimulation(sc.inputs)}
                      className="text-xs font-semibold text-royal-700 hover:underline"
                    >
                      Load into Twin
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(sc.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                        selected
                          ? 'bg-royal-700 text-white border-royal-700'
                          : 'bg-white text-slate-600 border-lavender-200 hover:bg-lavender-50'
                      }`}
                    >
                      {selected ? 'Selected' : 'Compare'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {comparedScenarios.length >= 2 && (
          <div className="mt-4 pt-4 border-t border-lavender-100 overflow-x-auto">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
              Side-by-Side Scenario Comparison
            </h3>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-lavender-100 text-slate-500">
                  <th className="py-2 pr-4">Scenario</th>
                  <th className="py-2 pr-4">Sleep</th>
                  <th className="py-2 pr-4">Study</th>
                  <th className="py-2 pr-4">Breaks</th>
                  <th className="py-2 pr-4">Activity</th>
                  <th className="py-2 pr-4">Proj. Mood</th>
                  <th className="py-2 pr-4">Proj. Stress</th>
                  <th className="py-2">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lavender-100/70">
                {comparedScenarios.map((sc) => (
                  <tr key={sc.id}>
                    <td className="py-2 pr-4 font-semibold text-slate-900">{sc.name}</td>
                    <td className="py-2 pr-4">{sc.inputs.sleepHours}h</td>
                    <td className="py-2 pr-4">{sc.inputs.studyHours}h</td>
                    <td className="py-2 pr-4">{sc.inputs.breakFrequency}/2h</td>
                    <td className="py-2 pr-4">{sc.inputs.physicalActivityMinutes}m</td>
                    <td className="py-2 pr-4">{sc.projected_outcomes.projectedMood}/5</td>
                    <td className="py-2 pr-4">{sc.projected_outcomes.projectedStress}/5</td>
                    <td className="py-2 font-bold text-royal-700">
                      {sc.projected_outcomes.projectedBalance}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Disclaimer */}
      <div className="rounded-2xl bg-white border border-lavender-200 p-4 flex items-start gap-3 text-xs text-slate-500">
        <ShieldAlert className="h-4.5 w-4.5 text-royal-700 shrink-0 mt-0.5" />
        <p>{outcomes?.disclaimer}</p>
      </div>
    </motion.div>
  );
}

