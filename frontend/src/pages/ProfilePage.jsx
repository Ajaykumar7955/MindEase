import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UserCog, Save, ShieldCheck, BookOpen, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, wellnessApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';

export default function ProfilePage() {
  const { user, setAuthenticatedUser } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    fullName: user?.full_name || '',
    institution: user?.institution || '',
    major: user?.major || '',
    academicYear: user?.academic_year || '',
  });
  const [saving, setSaving] = useState(false);

  const [journals, setJournals] = useState([]);
  const [journalForm, setJournalForm] = useState({ title: '', content: '' });
  const [savingJournal, setSavingJournal] = useState(false);

  useEffect(() => {
    setForm({
      fullName: user?.full_name || '',
      institution: user?.institution || '',
      major: user?.major || '',
      academicYear: user?.academic_year || '',
    });
  }, [user]);

  useEffect(() => {
    wellnessApi
      .getJournals()
      .then((res) => setJournals(res.data.journals || []))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authApi.updateProfile({
        fullName: form.fullName,
        institution: form.institution || null,
        major: form.major || null,
        academicYear: form.academicYear || null,
      });
      setAuthenticatedUser(res.data.user);
      showToast('Profile settings saved!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddJournal = async (e) => {
    e.preventDefault();
    if (!journalForm.content.trim()) return;
    setSavingJournal(true);
    try {
      const res = await wellnessApi.createJournal({
        title: journalForm.title.trim() || null,
        content: journalForm.content.trim(),
      });
      setJournals((prev) => [res.data.journal, ...prev]);
      setJournalForm({ title: '', content: '' });
      showToast('Journal reflection saved to your vault.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingJournal(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Profile &amp; Settings</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Update your student context and manage your private reflections.
          </p>
        </div>

        <Link to="/privacy" className="me-btn-secondary text-xs">
          <ShieldCheck className="h-4 w-4 text-royal-700" />
          Open Privacy Vault &amp; Password
        </Link>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Profile Form */}
        <div className="lg:col-span-6 me-card p-6">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
            <UserCog className="h-5 w-5 text-royal-700" />
            Student Profile
          </h2>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="me-label">Email Address (Verified)</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="me-input bg-lavender-50 text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="me-label">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="me-input"
              />
            </div>

            <div>
              <label className="me-label">College / University</label>
              <input
                type="text"
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                placeholder="e.g., National Institute of Technology"
                className="me-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="me-label">Major / Branch</label>
                <input
                  type="text"
                  value={form.major}
                  onChange={(e) => setForm({ ...form, major: e.target.value })}
                  placeholder="e.g., Computer Science"
                  className="me-input"
                />
              </div>
              <div>
                <label className="me-label">Academic Year</label>
                <select
                  value={form.academicYear}
                  onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                  className="me-input"
                >
                  <option value="">Select year</option>
                  <option value="Freshman / 1st Year">Freshman / 1st Year</option>
                  <option value="Sophomore / 2nd Year">Sophomore / 2nd Year</option>
                  <option value="Junior / 3rd Year">Junior / 3rd Year</option>
                  <option value="Senior / 4th Year">Senior / 4th Year</option>
                  <option value="Graduate / Masters">Graduate / Masters</option>
                  <option value="PhD / Doctoral">PhD / Doctoral</option>
                </select>
              </div>
            </div>

            <button type="submit" disabled={saving} className="me-btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        {/* Private Journal Reflections */}
        <div className="lg:col-span-6 me-card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-royal-700" />
            Private Wellness Journal
          </h2>

          <form onSubmit={handleAddJournal} className="space-y-3">
            <input
              type="text"
              value={journalForm.title}
              onChange={(e) => setJournalForm({ ...journalForm, title: e.target.value })}
              placeholder="Optional title (e.g., After midterms reflection)"
              className="me-input text-xs"
            />
            <textarea
              rows={3}
              required
              value={journalForm.content}
              onChange={(e) => setJournalForm({ ...journalForm, content: e.target.value })}
              placeholder="Write a quick private reflection..."
              className="me-input text-xs resize-none"
            />
            <button type="submit" disabled={savingJournal} className="me-btn-secondary text-xs">
              <Plus className="h-3.5 w-3.5" />
              {savingJournal ? 'Saving...' : 'Save Reflection'}
            </button>
          </form>

          <div className="pt-2 border-t border-lavender-100 space-y-2.5 max-h-64 overflow-y-auto">
            {journals.length === 0 ? (
              <p className="text-xs text-slate-500">No journal entries yet.</p>
            ) : (
              journals.map((j) => (
                <div key={j.id} className="rounded-xl bg-lavender-50/70 p-3 border border-lavender-100">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-900">
                      {j.title || 'Wellness Reflection'}
                    </p>
                    <span className="text-[10px] text-slate-400">
                      {String(j.created_at).slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 whitespace-pre-line">{j.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

