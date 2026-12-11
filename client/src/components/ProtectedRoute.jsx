import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ROLE_DASHBOARD_PATHS } from '../utils/constants';
import { LoadingSpinner } from './LoadingSpinner';

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner label="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const userRole = String(user?.role || '').trim().toLowerCase();
  const normalizedAllowed = (allowedRoles || []).map((r) => String(r).trim().toLowerCase());

  if (allowedRoles && !normalizedAllowed.includes(userRole)) {
    const myDashboard = ROLE_DASHBOARD_PATHS[userRole] || '/';

    const handleSwitchAccount = async () => {
      await logout();
      navigate('/login', { state: { from: location }, replace: true });
    };

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="card max-w-md p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-[#14213D]">Access Denied (403)</h2>
          <p className="mt-2 text-sm text-slate-600">
            Required role: <strong className="uppercase">{normalizedAllowed.join(' or ')}</strong>.
            <br />
            You are currently logged in as <strong className="uppercase">{userRole}</strong> (
            {user?.email}).
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(myDashboard, { replace: true })}
              className="btn-outline"
            >
              Go to My Dashboard
            </button>
            <button type="button" onClick={handleSwitchAccount} className="btn-primary">
              Switch account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
