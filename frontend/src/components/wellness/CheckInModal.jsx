import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Moon, Sparkles, Check, Plus } from 'lucide-react';
import { wellnessApi } from '../../services/mindeaseApi';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const PRESET_TRIGGERS = [
  'Upcoming Exam',
  'Assignment Deadline',
  'Low Sleep',
  'Heavy Lectures',
  'Group Project',
  'Placement Prep',
  'Social Fatigue',
  'Screen Overload',
];

const SCALE_LABELS = {
  mood: ['Very Low', 'Low', 'Steady', 'Good', 'Great'],
  stress: ['Very Calm', 'Mild', 'Moderate', 'High', 'Overwhelmed'],
  energy: ['Exhausted', 'Low', 'Moderate', 'Good', 'Energized'],
  academicLoad: ['Light', 'Manageable', 'Moderate', 'Heavy', 'Intense'],
};

export default function CheckInModal({ isOpen, onClose, initialCheckin = null, onSaved }) {
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);
  const [checkinDate, setCheckinDate] = useState(todayIso);
  const [mood, setMood] = useState(3);
  const [stress, setStress] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [sleepHours, setSleepHours] = useState(7.0);
  const [academicLoad, setAcademicLoad] = useState(3);
  const [stressTriggers, setStressTriggers] = useState([]);
  const [customTrigger, setCustomTrigger] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (initialCheckin) {
      setCheckinDate(initialCheckin.checkin_date || todayIso);
      setMood(Number(initialCheckin.mood || 3));
      setStress(Number(initialCheckin.stress || 3));
      setEnergy(Number(initialCheckin.energy || 3));
      setSleepHours(Number(initialCheckin.sleep_hours ?? 7.0));
      setAcademicLoad(Number(initialCheckin.academic_load ?? 3));
      setStressTriggers(initialCheckin.stress_triggers || []);
      setNote(initialCheckin.note || '');
    } else {
      setCheckinDate(todayIso);
      setMood(3);
      setStress(3);
      setEnergy(3);
      setSleepHours(7.0);
      setAcademicLoad(3);
      setStressTriggers([]);
      setNote('');
    }
  }, [initialCheckin, isOpen, todayIso]);

  const toggleTrigger = (tag) => {
    setStressTriggers((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 12)
    );
  };

  const addCustomTrigger = () => {
    const clean = customTrigger.trim();
    if (!clean) return;
    if (!stressTriggers.includes(clean)) {
      setStressTriggers((prev) => [...prev, clean].slice(0, 12));
    }
    setCustomTrigger('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        checkinDate,
        mood,
        stress,
        energy,
        sleepHours: Number(sleepHours),
        academicLoad,
        stressTriggers,
        note: note.trim() || null,
      };
      if (initialCheckin?.id) {
        await wellnessApi.updateCheckin(initialCheckin.id, payload);
        showToast('Check-in updated and analytics refreshed.', 'success');
      } else {
        await wellnessApi.saveCheckin(payload);
        showToast('Daily check-in recorded! Patterns & insights refreshed.', 'success');
      }
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const renderScale = (label, value, setter, typeKey) => (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">{label}</span>
        <span className="text-xs font-semibold text-royal-700 bg-lavender-100 px-2.5 py-0.5 rounded-full">
          {value}/5 — {SCALE_LABELS[typeKey][value - 1]}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((num) => {
          const active = value === num;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setter(num)}
              className={`py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                active
                  ? 'bg-royal-700 text-white border-royal-700 shadow-sm'
                  : 'bg-lavender-50/70 text-slate-700 border-lavender-200 hover:bg-lavender-100'
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-lavender-200 shadow-soft p-6 md:p-7"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-lavender-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-royal-700 bg-lavender-100 px-2.5 py-1 rounded-full mb-2">
                  <Sparkles className="h-3.5 w-3.5" />
                  Daily Wellness Check-In
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  {initialCheckin ? 'Edit Wellness Check-In' : 'How are you feeling today?'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Takes 30 seconds. Immediately updates your baseline, forecast, and recommendations.
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-xl p-2 text-slate-400 hover:bg-lavender-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              {!initialCheckin && (
                <div>
                  <label className="me-label">Check-In Date</label>
                  <input
                    type="date"
                    max={todayIso}
                    value={checkinDate}
                    onChange={(e) => setCheckinDate(e.target.value)}
                    className="me-input max-w-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {renderScale('Mood', mood, setMood, 'mood')}
                {renderScale('Stress Level', stress, setStress, 'stress')}
                {renderScale('Energy Level', energy, setEnergy, 'energy')}
                {renderScale('Academic Pressure', academicLoad, setAcademicLoad, 'academicLoad')}
              </div>

              <div className="rounded-2xl bg-gradient-to-r from-lavender-50 to-skycalm-50 border border-lavender-200/70 p-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                    <Moon className="h-4 w-4 text-royal-700" />
                    Sleep Duration
                  </label>
                  <span className="text-sm font-bold text-royal-800">{sleepHours} hours</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="12"
                  step="0.5"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="w-full accent-royal-700 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                  <span>2h</span>
                  <span>6h</span>
                  <span>8h (ideal range)</span>
                  <span>12h</span>
                </div>
              </div>

              <div>
                <label className="me-label">Optional Stress Triggers / Context</label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {PRESET_TRIGGERS.map((tag) => {
                    const selected = stressTriggers.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTrigger(tag)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-all ${
                          selected
                            ? 'bg-royal-700 text-white border-royal-700'
                            : 'bg-white text-slate-600 border-lavender-200 hover:bg-lavender-50'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customTrigger}
                    onChange={(e) => setCustomTrigger(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTrigger();
                      }
                    }}
                    placeholder="Add custom trigger (e.g., Lab viva)..."
                    className="me-input"
                  />
                  <button
                    type="button"
                    onClick={addCustomTrigger}
                    className="me-btn-secondary shrink-0"
                  >
                    <Plus className="h-4 w-4" /> Add
                  </button>
                </div>
              </div>

              <div>
                <label className="me-label">Optional Journal Note</label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Anything on your mind today? This is saved privately in your vault."
                  className="me-input resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-lavender-100">
                <button type="button" onClick={onClose} className="me-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="me-btn-primary">
                  {saving ? 'Saving...' : initialCheckin ? 'Update Check-In' : 'Save Daily Check-In'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

