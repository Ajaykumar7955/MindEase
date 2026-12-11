import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MailCheck, RefreshCw } from 'lucide-react';
import Logo from '../components/common/Logo';
import { authApi } from '../services/mindeaseApi';
import { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { verifyOtp } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(location.state?.email || '');
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(30);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await verifyOtp({ email: email.trim().toLowerCase(), otp: otp.trim() });
      showToast('Email verified! Welcome to MindEase.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setError('Please enter your registered email address first.');
      return;
    }
    setResending(true);
    setError('');
    try {
      await authApi.resendOtp({
        email: email.trim().toLowerCase(),
        purpose: 'email_verification',
      });
      showToast('A new 6-digit code was sent via Resend.', 'success');
      setCooldown(45);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setResending(false);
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
          <div className="h-12 w-12 rounded-2xl bg-lavender-100 text-royal-700 flex items-center justify-center mb-4">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Verify your email</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Enter the 6-digit verification code sent to your inbox. Codes expire in 10 minutes.
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleVerify} className="mt-6 space-y-4">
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

            <div>
              <label className="me-label">6-Digit OTP Code</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="me-input text-center text-2xl font-bold tracking-[0.4em]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || otp.length !== 6}
              className="w-full me-btn-primary py-3"
            >
              {submitting ? 'Verifying...' : 'Verify & Continue'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={resending || cooldown > 0}
              onClick={handleResend}
              className="inline-flex items-center gap-1.5 font-semibold text-royal-700 hover:underline disabled:text-slate-400 disabled:no-underline"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend verification code'}
            </button>

            <Link to="/login" className="text-slate-500 hover:text-slate-800 font-medium">
              Back to Login
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

