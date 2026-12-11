import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { KeyRound, ArrowRight } from 'lucide-react';
import Logo from '../components/common/Logo';
import { authApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const normalized = email.trim().toLowerCase();
      const res = await authApi.forgotPassword({ email: normalized });
      showToast(res.message, 'success');
      navigate('/reset-password', { state: { email: normalized } });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-lavender-50 via-white to-skycalm-50 flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="mb-8 flex justify-center">
          <Link to="/">
            <Logo />
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="me-card p-7 sm:p-8"
        >
          <div className="h-12 w-12 rounded-2xl bg-skycalm-100 text-skycalm-600 flex items-center justify-center mb-4">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Forgot your password?</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Enter your account email and we will send a 6-digit password reset code via Resend.
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="me-label">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
                className="me-input"
              />
            </div>

            <button type="submit" disabled={submitting} className="w-full me-btn-primary py-3">
              {submitting ? 'Sending Code...' : 'Send Reset Code'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Remembered your password?{' '}
            <Link to="/login" className="font-semibold text-royal-700 hover:underline">
              Back to Login
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

