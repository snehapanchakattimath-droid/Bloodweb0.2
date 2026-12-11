import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { NotificationBell } from '../components/NotificationBell';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { useAuth } from '../hooks/useAuth';
import { ROLE_DASHBOARD_PATHS } from '../utils/constants';

export default function NotificationsPage() {
  const { user } = useAuth();
  const dashboardPath = ROLE_DASHBOARD_PATHS[user?.role] || '/';

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to={dashboardPath}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#14213D] hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
            </Link>
            <span className="text-sm font-extrabold text-[#14213D] sm:text-base">
              Notification Center
            </span>
          </div>
          <NotificationBell />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <NotificationsPanel />
      </main>
    </div>
  );
}
