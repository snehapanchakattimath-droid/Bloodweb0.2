import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AlertTriangle, Droplet, ExternalLink, LogOut, Menu, Radio, X } from 'lucide-react';
import { NotificationBell } from '../components/NotificationBell';
import { useLiveTracking } from '../context/LiveTrackingContext';
import { useAuth } from '../hooks/useAuth';
import { ROLE_DASHBOARD_PATHS } from '../utils/constants';

export function DashboardLayout({ title, navItems }) {
  const { user, logout, forbiddenError, clearForbiddenError } = useAuth();
  const { activeSharing, geoError, stopSharing } = useLiveTracking() || {};
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    if (activeSharing) {
      await stopSharing('revoked');
    }
    await logout();
    navigate('/login');
  };

  const baseDashboardPath = ROLE_DASHBOARD_PATHS[user?.role] || '/';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#14213D] text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D62828] text-white">
            <Droplet className="h-4 w-4 fill-current" />
          </div>
          <span className="font-display text-base font-extrabold">
            Blood<span className="text-[#D62828]">web</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-300 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-white/10 px-5 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{title}</p>
        <p className="mt-1 truncate text-sm font-bold text-white">{user?.fullName}</p>
        <p className="truncate text-xs text-slate-300">{user?.email}</p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[#D62828] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {Icon && <Icon className="h-4 w-4 shrink-0" />}
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-white/10 p-4">
        <Link
          to="/"
          className="flex items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/20"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Public Website
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-red-500/20 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-[#14213D] hover:bg-slate-100 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-bold text-[#14213D] sm:text-lg">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700 sm:inline-block">
              {user?.role} Portal
            </span>
            <NotificationBell onViewAll={() => navigate(`${baseDashboardPath}/notifications`)} />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {user?.role === 'donor' && activeSharing && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 shadow-sm">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-3 w-3 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <Radio className="relative h-3 w-3 text-emerald-600" />
                </span>
                <div>
                  <p className="font-bold">
                    Sharing live location
                    {activeSharing.requestCode ? ` · ${activeSharing.requestCode}` : ''}
                  </p>
                  {geoError && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {geoError}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/track/${activeSharing.requestId}`}
                  className="rounded-lg border border-emerald-400 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  View Trip
                </Link>
                <button
                  type="button"
                  onClick={() => stopSharing('revoked')}
                  className="rounded-lg bg-[#D62828] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#b82020]"
                >
                  Stop sharing
                </button>
              </div>
            </div>
          )}

          {user?.role === 'donor' && !activeSharing && geoError && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{geoError}</span>
            </div>
          )}

          {forbiddenError && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <div>
                <p className="font-bold">Access Restricted (403)</p>
                <p className="text-xs text-amber-800">
                  {forbiddenError} You are currently signed in as{' '}
                  <strong className="uppercase">{user?.role}</strong>.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-primary py-1.5 px-3 text-xs"
                >
                  Switch account
                </button>
                <button
                  type="button"
                  onClick={clearForbiddenError}
                  className="btn-outline py-1.5 px-3 text-xs"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
