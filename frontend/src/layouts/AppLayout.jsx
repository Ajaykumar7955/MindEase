import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Activity,
  GraduationCap,
  Sliders,
  ShieldCheck,
  Trophy,
  UserCog,
  LogOut,
  PlusCircle,
  Menu,
  X,
} from 'lucide-react';
import Logo from '../components/common/Logo';
import CheckInModal from '../components/wellness/CheckInModal';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/forecast', label: 'Stress Forecast', icon: Activity },
  { to: '/academic', label: 'Academic Load', icon: GraduationCap },
  { to: '/digital-twin', label: 'Digital Twin', icon: Sliders },
  { to: '/challenges', label: 'Challenges', icon: Trophy },
  { to: '/privacy', label: 'Privacy Vault', icon: ShieldCheck },
  { to: '/profile', label: 'Profile & Settings', icon: UserCog },
];

const MOBILE_PRIMARY_NAV = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/forecast', label: 'Forecast', icon: Activity },
  { to: '/academic', label: 'Academic', icon: GraduationCap },
  { to: '/digital-twin', label: 'Twin', icon: Sliders },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [editingCheckin, setEditingCheckin] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const openCheckIn = (checkin = null) => {
    setEditingCheckin(checkin);
    setCheckInOpen(true);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = (user?.full_name || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
      isActive
        ? 'bg-gradient-to-r from-royal-700 to-royal-600 text-white shadow-sm'
        : 'text-slate-600 hover:bg-lavender-100/80 hover:text-royal-800'
    }`;

  return (
    <div className="min-h-screen bg-lavender-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-lavender-200/80 z-30 w-64">
        <div className="p-5 border-b border-lavender-100">
          <Logo />
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} className={navLinkClass}>
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-lavender-100 space-y-3">
          <button
            onClick={() => openCheckIn(null)}
            className="w-full me-btn-primary justify-center"
          >
            <PlusCircle className="h-4 w-4" />
            Daily Check-In
          </button>

          <div className="flex items-center justify-between rounded-xl bg-lavender-50 p-2.5 border border-lavender-200/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-lg bg-royal-700 text-white flex items-center justify-center text-xs font-bold shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">{user?.full_name}</p>
                <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Log out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-lavender-200/70 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 lg:hidden">
            <Logo compact />
            <span className="font-display font-bold text-slate-900">MindEase</span>
          </div>

          <div className="hidden lg:block">
            <p className="text-xs font-medium text-slate-500">
              Personal Pattern Intelligence • Non-diagnostic student wellness companion
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => openCheckIn(null)}
              className="me-btn-primary py-2 px-3.5 text-xs sm:text-sm"
            >
              <PlusCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Daily Check-In</span>
              <span className="sm:hidden">Check-In</span>
            </button>
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-xl p-2 border border-lavender-200 text-slate-700 hover:bg-lavender-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          <Outlet context={{ openCheckIn, refreshTick, triggerRefresh: () => setRefreshTick((t) => t + 1) }} />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-lavender-200 px-2 py-1.5 flex items-center justify-around">
        {MOBILE_PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-medium ${
                  isActive ? 'text-royal-700 bg-lavender-100/70' : 'text-slate-500'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-medium text-slate-500"
        >
          <Menu className="h-4.5 w-4.5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Full Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative ml-auto w-72 max-w-full bg-white h-full shadow-soft flex flex-col p-5">
            <div className="flex items-center justify-between pb-4 border-b border-lavender-100">
              <Logo />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-lavender-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={navLinkClass}
                  >
                    <Icon className="h-4.5 w-4.5" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <button
              onClick={handleLogout}
              className="me-btn-secondary w-full justify-center text-rose-700 border-rose-200 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </button>
          </div>
        </div>
      )}

      {/* Global Daily Check-In Modal */}
      <CheckInModal
        isOpen={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        initialCheckin={editingCheckin}
        onSaved={() => setRefreshTick((t) => t + 1)}
      />
    </div>
  );
}

