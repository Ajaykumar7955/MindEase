import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Download,
  FileText,
  FileSpreadsheet,
  FileJson,
  Trash2,
  Lock,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { authApi, privacyApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LoadingState from '../components/common/LoadingState';

const CATEGORY_TABS = [
  { key: 'checkins', label: 'Wellness Check-ins' },
  { key: 'journals', label: 'Journal Records' },
  { key: 'academic', label: 'Academic Events' },
  { key: 'challenges', label: 'Challenge History' },
  { key: 'scenarios', label: 'Saved Simulations' },
];

export default function PrivacyVaultPage() {
  const { user, setAuthenticatedUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('checkins');
  const [downloading, setDownloading] = useState('');

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwSaving, setPwSaving] = useState(false);

  const [prefs, setPrefs] = useState(
    user?.notification_preferences || {
      email_digest: true,
      stress_alerts: true,
      academic_reminders: true,
      challenge_reminders: true,
    }
  );
  const [prefsSaving, setPrefsSaving] = useState(false);

  const [deleteAllConfirm, setDeleteAllConfirm] = useState(false);
  const [deleteAccountModal, setDeleteAccountModal] = useState(false);
  const [deleteAccountForm, setDeleteAccountForm] = useState({
    password: '',
    confirmation: '',
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await privacyApi.getOverview();
      setOverview(res.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleExport = async (format) => {
    setDownloading(format);
    try {
      const blob = await privacyApi.downloadExport(format);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const ext = format === 'pdf' ? 'pdf' : format === 'csv' ? 'csv' : 'json';
      link.download = `mindease-export-${new Date().toISOString().slice(0, 10)}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast(`${format.toUpperCase()} export downloaded.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDownloading('');
    }
  };

  const handleDeleteRecord = async (category, id) => {
    try {
      await privacyApi.deleteRecord(category, id);
      showToast('Record permanently deleted.', 'info');
      await loadOverview();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteAllWellnessData = async () => {
    try {
      await privacyApi.deleteAllWellnessData();
      setDeleteAllConfirm(false);
      showToast('All wellness, academic, and simulation records deleted.', 'success');
      await loadOverview();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setPwSaving(true);
    try {
      const res = await privacyApi.changePassword(pwForm);
      showToast(res.message, 'success');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setPwSaving(false);
    }
  };

  const handleSavePrefs = async () => {
    setPrefsSaving(true);
    try {
      const res = await authApi.updateProfile({ notificationPreferences: prefs });
      setAuthenticatedUser(res.data.user);
      showToast('Notification preferences updated.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setPrefsSaving(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    try {
      await privacyApi.deleteAccount(deleteAccountForm);
      await logout();
      showToast('Your account and all data have been permanently deleted.', 'info');
      navigate('/');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingState message="Loading your Privacy Vault..." />;

  const records = overview?.records?.[activeCategory] || [];

  const getRecordSummary = (cat, item) => {
    if (cat === 'checkins') {
      return `${item.checkin_date} — Mood ${item.mood}/5, Stress ${item.stress}/5, Sleep ${item.sleep_hours}h`;
    }
    if (cat === 'journals') {
      return `${item.title || 'Journal Entry'} — ${item.content?.slice(0, 80)}`;
    }
    if (cat === 'academic') {
      return `${item.title} (${item.category}) — Due ${String(item.due_date).slice(0, 10)}`;
    }
    if (cat === 'challenges') {
      return `${item.wellness_challenges?.title || 'Challenge'} — ${item.status} (${item.progress_count}/${item.target_count})`;
    }
    if (cat === 'scenarios') {
      return `${item.name} — Projected Balance ${item.projected_outcomes?.projectedBalance ?? '—'}%`;
    }
    return item.id;
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 text-royal-800 px-3 py-1 text-xs font-semibold mb-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Privacy-First Personal Data Vault
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Your Data, Your Control</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Inspect every stored category, export reports, delete individual entries, or erase your
            account.
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleExport('json')}
            disabled={downloading === 'json'}
            className="me-btn-secondary text-xs"
          >
            <FileJson className="h-4 w-4 text-royal-700" />
            {downloading === 'json' ? 'Exporting...' : 'Export JSON'}
          </button>
          <button
            onClick={() => handleExport('csv')}
            disabled={downloading === 'csv'}
            className="me-btn-secondary text-xs"
          >
            <FileSpreadsheet className="h-4 w-4 text-skycalm-600" />
            {downloading === 'csv' ? 'Exporting...' : 'Download CSV'}
          </button>
          <button
            onClick={() => handleExport('pdf')}
            disabled={downloading === 'pdf'}
            className="me-btn-primary text-xs"
          >
            <FileText className="h-4 w-4" />
            {downloading === 'pdf' ? 'Building PDF...' : 'Download PDF Report'}
          </button>
        </div>
      </div>

      {/* 7 Data Category Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(overview?.categories || []).map((cat) => (
          <div key={cat.key} className="me-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-800">{cat.label}</p>
              <span className="rounded-full bg-lavender-100 text-royal-800 px-2.5 py-0.5 text-xs font-bold">
                {cat.count}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">{cat.description}</p>
          </div>
        ))}
      </div>

      {/* Individual Record Browser & Deletion */}
      <div className="me-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Manage Individual Records</h2>
            <p className="text-xs text-slate-500">
              Delete any specific entry permanently from Supabase PostgreSQL
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveCategory(tab.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  activeCategory === tab.key
                    ? 'bg-royal-700 text-white border-royal-700'
                    : 'bg-white text-slate-600 border-lavender-200 hover:bg-lavender-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {records.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center bg-lavender-50/50 rounded-xl">
            No records stored in this category.
          </p>
        ) : (
          <div className="divide-y divide-lavender-100 max-h-80 overflow-y-auto pr-1">
            {records.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                <p className="text-xs text-slate-700 font-medium truncate">
                  {getRecordSummary(activeCategory, item)}
                </p>
                <button
                  onClick={() => handleDeleteRecord(activeCategory, item.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Data Usage Explanation + Notification Preferences + Change Password */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Data Usage Explanation */}
        <div className="me-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Download className="h-4.5 w-4.5 text-royal-700" />
            How Your Data Is Used
          </h2>
          <ul className="space-y-2.5">
            {(overview?.dataUsageExplanation || []).map((line, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Notification Preferences */}
        <div className="me-card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Notification Preferences</h2>
          <div className="space-y-3">
            {[
              { key: 'email_digest', label: 'Weekly wellness summary digest' },
              { key: 'stress_alerts', label: 'Early pattern shift notifications' },
              { key: 'academic_reminders', label: 'Academic deadline overlap alerts' },
              { key: 'challenge_reminders', label: 'Gentle challenge encouragement' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between rounded-xl border border-lavender-100 p-3 cursor-pointer hover:bg-lavender-50/40"
              >
                <span className="text-xs font-medium text-slate-700">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={(e) => setPrefs({ ...prefs, [item.key]: e.target.checked })}
                  className="h-4 w-4 accent-royal-700"
                />
              </label>
            ))}
          </div>
          <button
            onClick={handleSavePrefs}
            disabled={prefsSaving}
            className="w-full me-btn-secondary text-xs"
          >
            {prefsSaving ? 'Saving...' : 'Save Notification Preferences'}
          </button>
        </div>

        {/* Change Password */}
        <div className="me-card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Lock className="h-4.5 w-4.5 text-royal-700" />
            Change Password
          </h2>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              placeholder="Current password"
              className="me-input text-xs"
            />
            <input
              type="password"
              required
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              placeholder="New password (min 8 chars)"
              className="me-input text-xs"
            />
            <input
              type="password"
              required
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              placeholder="Confirm new password"
              className="me-input text-xs"
            />
            <button type="submit" disabled={pwSaving} className="w-full me-btn-primary text-xs">
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-rose-900 flex items-center gap-2">
            <AlertTriangle className="h-4.5 w-4.5 text-rose-600" />
            Data Erasure &amp; Account Deletion
          </h2>
          <p className="text-xs text-rose-700 mt-1">
            Delete all wellness records while keeping your login, or permanently delete your entire
            account.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {!deleteAllConfirm ? (
            <button
              onClick={() => setDeleteAllConfirm(true)}
              className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              Delete All Wellness Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={handleDeleteAllWellnessData}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirm Wipe Data
              </button>
              <button
                onClick={() => setDeleteAllConfirm(false)}
                className="me-btn-secondary py-2 px-3 text-xs"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            onClick={() => setDeleteAccountModal(true)}
            className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
          >
            Permanently Delete Account
          </button>
        </div>
      </div>

      {/* Permanent Account Delete Modal */}
      {deleteAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white border border-rose-200 shadow-soft p-6 space-y-4">
            <h3 className="text-lg font-bold text-rose-900">Permanently Delete Account</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              This removes your profile and all wellness, academic, and simulation records
              immediately. Type <strong>DELETE MY ACCOUNT</strong> and enter your password to
              confirm.
            </p>
            <form onSubmit={handleDeleteAccount} className="space-y-3">
              <input
                type="password"
                required
                value={deleteAccountForm.password}
                onChange={(e) =>
                  setDeleteAccountForm({ ...deleteAccountForm, password: e.target.value })
                }
                placeholder="Your current password"
                className="me-input text-xs"
              />
              <input
                type="text"
                required
                value={deleteAccountForm.confirmation}
                onChange={(e) =>
                  setDeleteAccountForm({ ...deleteAccountForm, confirmation: e.target.value })
                }
                placeholder="Type DELETE MY ACCOUNT"
                className="me-input text-xs"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteAccountModal(false)}
                  className="me-btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
                >
                  Confirm Permanent Deletion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
}

