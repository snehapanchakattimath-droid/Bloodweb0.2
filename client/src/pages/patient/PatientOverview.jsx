import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, ClipboardList, Clock, PlusCircle, Search, Siren } from 'lucide-react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatCard } from '../../components/StatCard';
import { useAuth } from '../../hooks/useAuth';
import { patientService } from '../../services';
import { formatDate } from '../../utils/formatters';

export default function PatientOverview() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    patientService
      .getOverview()
      .then(setData)
      .catch(() => setError('Unable to load patient dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading patient dashboard..." />;
  if (error) return <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  const stats = data?.stats || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#14213D]">
            Hello, {user?.fullName}
          </h2>
          <p className="text-sm text-slate-500">
            Search verified blood banks, create requests, and track fulfillment in real time.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/dashboard/patient/find-blood" className="btn-outline text-xs">
            <Search className="h-4 w-4" /> Find Blood
          </Link>
          <Link to="/dashboard/patient/create-request" className="btn-primary text-xs">
            <PlusCircle className="h-4 w-4" /> New Blood Request
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Requests"
          value={stats.totalRequests}
          icon={ClipboardList}
          accent="navy"
        />
        <StatCard
          title="Active Requests"
          value={stats.activeRequests}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Fulfilled"
          value={stats.fulfilledRequests}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Emergency Requests"
          value={stats.emergencyRequests}
          subtitle={`${stats.unreadNotifications || 0} unread alerts`}
          icon={Siren}
          accent="red"
        />
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-[#14213D]">Recent Blood Requests</h3>
          <Link
            to="/dashboard/patient/track"
            className="text-xs font-semibold text-[#D62828] hover:underline"
          >
            Track All Requests →
          </Link>
        </div>

        {!data?.recentRequests?.length ? (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-500">You have not submitted any blood requests yet.</p>
            <Link to="/dashboard/patient/create-request" className="btn-primary mt-4 text-xs">
              Create Your First Request
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {data.recentRequests.map((r) => (
              <div key={r._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <BloodGroupBadge group={r.bloodGroup} />
                  <div>
                    <p className="text-sm font-bold text-[#14213D]">
                      {r.requestCode} — {r.patientName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.componentType} · {r.requiredUnits} unit(s) · {r.hospitalName} ({r.city}) ·{' '}
                      {formatDate(r.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={r.urgencyLevel} />
                  <StatusBadge status={r.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {stats.unreadNotifications > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-2.5 text-sm text-[#14213D]">
            <Bell className="h-5 w-5 text-[#D62828]" />
            <span>
              You have <strong>{stats.unreadNotifications}</strong> unread notification(s).
            </span>
          </div>
          <Link to="/dashboard/patient/notifications" className="text-xs font-bold text-[#D62828] hover:underline">
            View Notifications
          </Link>
        </div>
      )}
    </div>
  );
}
