import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Sparkles,
  GraduationCap,
  Sliders,
  ShieldCheck,
  Trophy,
  ArrowRight,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import Logo from '../components/common/Logo';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Activity,
    title: 'Early Stress Pattern Forecasting',
    desc: 'Spot personal combinations of shorter sleep, rising workload, and stress trends before burnout builds.',
    accent: 'bg-lavender-100 text-royal-700',
  },
  {
    icon: GraduationCap,
    title: 'Smart Academic Load Intelligence',
    desc: 'Track exams, projects, and technical interviews with overlapping deadline detection and weekly pacing tips.',
    accent: 'bg-skycalm-100 text-skycalm-600',
  },
  {
    icon: Sliders,
    title: 'Personal Wellness Digital Twin',
    desc: 'Simulate how sleeping 7.5h or taking structured breaks relates to your recorded mood, stress, and energy.',
    accent: 'bg-lavender-100 text-royal-700',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy-First Personal Vault',
    desc: 'Export JSON, CSV, or PDF reports anytime, delete individual entries, or wipe your account with full control.',
    accent: 'bg-skycalm-100 text-skycalm-600',
  },
  {
    icon: Trophy,
    title: 'Gentle Wellness Challenges',
    desc: 'Optional daily and weekly self-care habits with encouraging badges and zero streak penalties.',
    accent: 'bg-lavender-100 text-royal-700',
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-b from-lavender-50 via-white to-skycalm-50/50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-lavender-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link to="/dashboard" className="me-btn-primary">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-slate-700 hover:text-royal-700 px-3 py-2"
                >
                  Log in
                </Link>
                <Link to="/register" className="me-btn-primary">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-lavender-100 border border-lavender-200 px-3.5 py-1.5 text-xs font-semibold text-royal-800">
              <Sparkles className="h-3.5 w-3.5 text-royal-700" />
              Built for College Students • Transparent Pattern Intelligence
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-slate-900 leading-[1.1]">
              Understand your personal{' '}
              <span className="bg-gradient-to-r from-royal-700 via-royal-600 to-skycalm-600 bg-clip-text text-transparent">
                wellness rhythm
              </span>{' '}
              before deadlines collide.
            </h1>

            <p className="text-lg text-slate-600 max-w-2xl leading-relaxed">
              MindEase connects your daily mood, sleep, energy, and academic calendar into an
              explainable personal intelligence workspace — helping you pace busy weeks, simulate
              habit shifts, and stay in complete control of your private data.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={isAuthenticated ? '/dashboard' : '/register'} className="me-btn-primary px-6 py-3 text-base">
                {isAuthenticated ? 'Go to Dashboard' : 'Create Free Student Account'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="me-btn-secondary px-6 py-3 text-base">
                Sign In
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Explainable personal analytics
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-royal-700" /> Row-level data isolation
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-skycalm-600" /> Non-diagnostic reflection tool
              </span>
            </div>
          </motion.div>

          {/* Right Preview Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="rounded-3xl bg-white border border-lavender-200 shadow-soft p-6 space-y-5 relative overflow-hidden">
              <div className="absolute -top-16 -right-16 h-40 w-40 rounded-full bg-lavender-200/40 blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-royal-700">
                    Pattern Preview
                  </p>
                  <h3 className="text-lg font-bold text-slate-900">Personal Digital Twin</h3>
                </div>
                <span className="rounded-full bg-skycalm-100 text-skycalm-600 px-3 py-1 text-xs font-semibold">
                  Interactive
                </span>
              </div>

              <div className="rounded-2xl bg-lavender-50/90 border border-lavender-200/70 p-4 space-y-2">
                <p className="text-xs font-semibold text-royal-800">Example Pattern Insight</p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  “Your sleep duration has averaged 5.8h while 3 deadlines overlap this week.
                  Simulating 7.5h sleep and 2 study breaks projects a gentler stress curve.”
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white border border-lavender-200 p-3 text-center">
                  <p className="text-[11px] font-medium text-slate-500">Sleep Shift</p>
                  <p className="text-lg font-bold text-royal-700 mt-0.5">+1.7h</p>
                </div>
                <div className="rounded-2xl bg-white border border-lavender-200 p-3 text-center">
                  <p className="text-[11px] font-medium text-slate-500">Projected Stress</p>
                  <p className="text-lg font-bold text-emerald-600 mt-0.5">-0.8</p>
                </div>
                <div className="rounded-2xl bg-white border border-lavender-200 p-3 text-center">
                  <p className="text-[11px] font-medium text-slate-500">Balance</p>
                  <p className="text-lg font-bold text-skycalm-600 mt-0.5">78%</p>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                MindEase uses transparent statistical modeling on your own check-ins. It does not
                provide medical diagnoses.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Five Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-bold text-slate-900">
            Five integrated intelligence engines for student life
          </h2>
          <p className="mt-3 text-slate-600">
            Designed to replace generic wellness checklists with clear, personal pattern awareness.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="me-card p-6 hover:border-lavender-300 transition-all"
              >
                <div className={`h-11 w-11 rounded-2xl flex items-center justify-center mb-4 ${feat.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{feat.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-lavender-200/80 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} MindEase. Student Mental Wellness & Personal Pattern Intelligence.</p>
          <p>Privacy-first • Supabase PostgreSQL RLS • Non-diagnostic companion</p>
        </div>
      </footer>
    </div>
  );
}

