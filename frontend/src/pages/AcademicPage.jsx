import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  GraduationCap,
  Plus,
  Calendar as CalendarIcon,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { academicApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingState from '../components/common/LoadingState';

const CATEGORIES = [
  { value: 'examination', label: 'Examination' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'project', label: 'Project' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'placement_test', label: 'Placement Test' },
  { value: 'technical_interview', label: 'Technical Interview' },
  { value: 'other', label: 'Other Deadline' },
];

const PRIORITY_STYLES = {
  low: 'bg-slate-100 text-slate-700',
  medium: 'bg-skycalm-100 text-skycalm-700',
  high: 'bg-amber-100 text-amber-800',
  critical: 'bg-rose-100 text-rose-700',
};

const EMPTY_FORM = {
  title: '',
  category: 'assignment',
  dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  priority: 'medium',
  estimatedHours: 3,
  progress: 0,
  completed: false,
  notes: '',
};

export default function AcademicPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState('list'); // list | weekly | monthly
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await academicApi.getAnalysis();
      setEvents(res.data.events || []);
      setAnalysis(res.data.analysis);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (ev) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      category: ev.category,
      dueDate: String(ev.due_date).slice(0, 10),
      priority: ev.priority,
      estimatedHours: Number(ev.estimated_hours),
      progress: Number(ev.progress || 0),
      completed: Boolean(ev.completed),
      notes: ev.notes || '',
    });
    setModalOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await academicApi.updateEvent(editingId, form);
        showToast('Academic event updated!', 'success');
      } else {
        await academicApi.createEvent(form);
        showToast('Academic event added!', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleComplete = async (ev) => {
    try {
      await academicApi.updateEvent(ev.id, {
        completed: !ev.completed,
        progress: !ev.completed ? 100 : 50,
      });
      showToast(!ev.completed ? 'Task marked complete!' : 'Task reopened.', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await academicApi.deleteEvent(id);
      showToast('Academic event deleted.', 'info');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  // Monthly calendar days
  const monthDays = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        iso,
        dayEvents: events.filter((ev) => String(ev.due_date).slice(0, 10) === iso),
      });
    }
    return cells;
  }, [calendarDate, events]);

  // Weekly 7-day rolling window
  const weekDays = useMemo(() => {
    const base = new Date(calendarDate);
    const day = base.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    base.setDate(base.getDate() + diff);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      return {
        label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
        iso,
        dayEvents: events.filter((ev) => String(ev.due_date).slice(0, 10) === iso),
      };
    });
  }, [calendarDate, events]);

  if (loading) return <LoadingState message="Analyzing your academic workload..." />;

  const summary = analysis?.summary || {};

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Smart Academic Load Intelligence</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track deadlines, detect overlapping crunches, and pace preparation across weeks.
          </p>
        </div>

        <button onClick={openCreateModal} className="me-btn-primary">
          <Plus className="h-4 w-4" /> Add Academic Event
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="me-card p-4">
          <p className="text-xs font-semibold text-slate-500">Active Tasks</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.activeCount ?? 0}</p>
          <p className="text-xs text-slate-500 mt-0.5">{summary.completedCount ?? 0} completed</p>
        </div>
        <div className="me-card p-4">
          <p className="text-xs font-semibold text-slate-500">Next 7 Days</p>
          <p className="text-2xl font-bold text-royal-700 mt-1">
            {summary.upcoming7DaysCount ?? 0} due
          </p>
          <p className="text-xs text-slate-500 mt-0.5">{summary.hoursNext7Days ?? 0}h remaining</p>
        </div>
        <div className="me-card p-4">
          <p className="text-xs font-semibold text-slate-500">Total Remaining Prep</p>
          <p className="text-2xl font-bold text-skycalm-600 mt-1">
            {summary.totalRemainingHours ?? 0}h
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Adjusted by task progress</p>
        </div>
        <div className="me-card p-4">
          <p className="text-xs font-semibold text-slate-500">Overlapping Windows</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {analysis?.overlaps?.length ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">48-hour clusters</p>
        </div>
      </div>

      {/* Weekly Workload Chart + Smart Scheduling Suggestions */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 me-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">6-Week Academic Workload</h2>
              <p className="text-xs text-slate-500">
                Remaining prep hours per week (amber highlights busy weeks)
              </p>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analysis?.weeklyLoad || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="estimatedHours" name="Remaining Hours" radius={[8, 8, 0, 0]}>
                  {(analysis?.weeklyLoad || []).map((entry, idx) => (
                    <Cell key={idx} fill={entry.isBusyWeek ? '#F59E0B' : '#6D28D9'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 me-card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-royal-700" />
            Smart Scheduling Suggestions
          </h2>

          <div className="space-y-2.5">
            {(analysis?.suggestions || []).map((tip, i) => (
              <div
                key={i}
                className="rounded-xl bg-lavender-50/90 border border-lavender-200/80 p-3 text-xs text-slate-700 leading-relaxed"
              >
                {tip}
              </div>
            ))}
          </div>

          {analysis?.overlaps?.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-1">
              <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Overlapping Deadlines Detected
              </p>
              {analysis.overlaps.map((ov, i) => (
                <p key={i} className="text-xs text-amber-800">
                  • {ov.titles.join(' + ')} ({ov.totalRemainingHours}h within 48h)
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* View Switcher: List / Weekly / Monthly */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[
            { key: 'list', label: 'Upcoming & All Tasks' },
            { key: 'weekly', label: 'Weekly Calendar' },
            { key: 'monthly', label: 'Monthly Calendar' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setViewMode(tab.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-all ${
                viewMode === tab.key
                  ? 'bg-royal-700 text-white border-royal-700'
                  : 'bg-white text-slate-600 border-lavender-200 hover:bg-lavender-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {viewMode !== 'list' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const d = new Date(calendarDate);
                if (viewMode === 'monthly') d.setMonth(d.getMonth() - 1);
                else d.setDate(d.getDate() - 7);
                setCalendarDate(d);
              }}
              className="me-btn-secondary p-2"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-slate-700 min-w-[130px] text-center">
              {calendarDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </span>
            <button
              onClick={() => {
                const d = new Date(calendarDate);
                if (viewMode === 'monthly') d.setMonth(d.getMonth() + 1);
                else d.setDate(d.getDate() + 7);
                setCalendarDate(d);
              }}
              className="me-btn-secondary p-2"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* View Content */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {events.length === 0 ? (
            <div className="me-card p-8 text-center">
              <CalendarIcon className="h-9 w-9 text-royal-700 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">No academic events added yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Add exams, assignments, projects, or interviews to unlock workload analysis.
              </p>
              <button onClick={openCreateModal} className="me-btn-primary mt-4 text-xs">
                <Plus className="h-4 w-4" /> Add First Event
              </button>
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className={`me-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  ev.completed ? 'opacity-70' : ''
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    onClick={() => handleToggleComplete(ev)}
                    className={`mt-0.5 h-5 w-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      ev.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-lavender-300 hover:border-royal-700'
                    }`}
                    title="Toggle complete"
                  >
                    {ev.completed && <CheckCircle2 className="h-3.5 w-3.5" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-sm font-bold text-slate-900 ${
                          ev.completed ? 'line-through text-slate-500' : ''
                        }`}
                      >
                        {ev.title}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          PRIORITY_STYLES[ev.priority] || PRIORITY_STYLES.medium
                        }`}
                      >
                        {ev.priority}
                      </span>
                      <span className="rounded-full bg-lavender-100 text-royal-800 px-2 py-0.5 text-[10px] font-semibold capitalize">
                        {ev.category.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs text-slate-500">
                      <span>Due: {String(ev.due_date).slice(0, 10)}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {ev.estimated_hours}h estimated
                      </span>
                      <span>Progress: {ev.progress}%</span>
                    </div>

                    <div className="mt-2 h-1.5 w-full max-w-md rounded-full bg-lavender-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-royal-700 transition-all"
                        style={{ width: `${ev.progress}%` }}
                      />
                    </div>

                    {ev.notes && <p className="mt-2 text-xs text-slate-600">{ev.notes}</p>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => openEditModal(ev)}
                    className="me-btn-secondary py-1.5 px-3 text-xs"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(ev.id)}
                    className="rounded-xl p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    aria-label="Delete event"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {viewMode === 'weekly' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDays.map((wd) => (
            <div key={wd.iso} className="me-card p-3.5 min-h-[170px]">
              <p className="text-xs font-bold text-royal-800 pb-2 border-b border-lavender-100">
                {wd.label}
              </p>
              <div className="mt-2.5 space-y-2">
                {wd.dayEvents.map((ev) => (
                  <button
                    key={ev.id}
                    onClick={() => openEditModal(ev)}
                    className="w-full text-left rounded-lg bg-lavender-50 hover:bg-lavender-100 p-2 border border-lavender-200/70"
                  >
                    <p className="text-[11px] font-semibold text-slate-900 truncate">{ev.title}</p>
                    <p className="text-[10px] text-slate-500">
                      {ev.estimated_hours}h • {ev.priority}
                    </p>
                  </button>
                ))}
                {wd.dayEvents.length === 0 && (
                  <p className="text-[11px] text-slate-400 italic">No deadlines</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {viewMode === 'monthly' && (
        <div className="me-card p-4 overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500 pb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {monthDays.map((cell, idx) =>
                cell ? (
                  <div
                    key={cell.iso}
                    className="min-h-[92px] rounded-xl border border-lavender-100 bg-lavender-50/30 p-2"
                  >
                    <span className="text-xs font-semibold text-slate-700">{cell.day}</span>
                    <div className="mt-1 space-y-1">
                      {cell.dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          onClick={() => openEditModal(ev)}
                          className="block w-full truncate text-left rounded bg-royal-700/10 text-royal-900 px-1.5 py-0.5 text-[10px] font-medium hover:bg-royal-700/20"
                        >
                          {ev.title}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div key={`empty-${idx}`} className="min-h-[92px]" />
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Event Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-lavender-200 shadow-soft p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-lavender-100">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Academic Event' : 'Add Academic Event'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-lavender-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="mt-4 space-y-4">
              <div>
                <label className="me-label">Event Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Operating Systems Midterm"
                  className="me-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="me-label">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="me-input"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="me-label">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="me-input"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="me-label">Due Date</label>
                  <input
                    type="date"
                    required
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="me-input"
                  />
                </div>
                <div>
                  <label className="me-label">Estimated Prep Hours</label>
                  <input
                    type="number"
                    min="0"
                    max="200"
                    step="0.5"
                    required
                    value={form.estimatedHours}
                    onChange={(e) => setForm({ ...form, estimatedHours: Number(e.target.value) })}
                    className="me-input"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="me-label mb-0">Preparation Progress</label>
                  <span className="text-xs font-bold text-royal-700">{form.progress}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={form.progress}
                  onChange={(e) => {
                    const pct = Number(e.target.value);
                    setForm({ ...form, progress: pct, completed: pct === 100 });
                  }}
                  className="w-full accent-royal-700"
                />
              </div>

              <div>
                <label className="me-label">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Key chapters, rubric notes, or interview topics..."
                  className="me-input resize-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-lavender-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="me-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="me-btn-primary">
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
}

