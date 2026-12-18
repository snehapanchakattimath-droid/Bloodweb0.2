import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Bell, Calendar, CheckCircle2, Droplet } from 'lucide-react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatCard } from '../../components/StatCard';
import { useNotifications } from '../../hooks/useNotifications';
import { donorService } from '../../services';
import { formatDate, getApiErrorMessage } from '../../utils/formatters';

export default function DonorOverview() {
  const { unreadCount, notifications } = useNotifications();
  const [donor, setDonor] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingAvail, setUpdatingAvail] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [profileRes, reqRes] = await Promise.all([
        donorService.getMyProfile(),
        donorService.getIncomingRequests(),
      ]);
      setDonor(profileRes.donor);
      setRequests(reqRes.requests || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const latestRelevantNotifKey = notifications
    .filter((n) =>
      ['NEW_REQUEST', 'matching_request', 'REQUEST_FULFILLED', 'request_status'].includes(n.type)
    )
    .slice(0, 5)
    .map((n) => `${n._id}:${n.action_status || ''}`)
    .join('|');
  useEffect(() => {
    if (!latestRelevantNotifKey) return;
    donorService
      .getIncomingRequests()
      .then((reqRes) => setRequests(reqRes.requests || []))
      .catch(() => {});
  }, [latestRelevantNotifKey]);

  const toggleAvailability = async () => {
    if (!donor) return;
    setUpdatingAvail(true);
    setError('');
    try {
      const next = donor.availabilityStatus === 'available' ? 'unavailable' : 'available';
      const res = await donorService.updateAvailability(next);
      setDonor((prev) => ({
        ...prev,
        availabilityStatus: res?.donor?.availabilityStatus || next,
      }));
    } catch {
      setError('Unable to update availability status.');
    } finally {
      setUpdatingAvail(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading donor dashboard..." />;
  if (error) {
    return <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#14213D]">
            Welcome back, {donor?.userId?.fullName}
          </h2>
          <p className="text-sm text-slate-500">
            Manage your availability, incoming requests, and verified donation records.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleAvailability}
          disabled={updatingAvail}
          className={donor?.availabilityStatus === 'available' ? 'btn-outline' : 'btn-primary'}
        >
          {updatingAvail
            ? 'Updating...'
            : donor?.availabilityStatus === 'available'
              ? 'Set as Unavailable'
              : 'Mark Myself Available'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Blood Group"
          value={donor?.bloodGroup}
          subtitle={`${donor?.city || ''}`}
          icon={Droplet}
          accent="red"
        />
        <StatCard
          title="Availability"
          value={(donor?.availabilityStatus || 'available').replace(/_/g, ' ')}
          subtitle="Donation readiness"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Total Donations"
          value={donor?.totalDonations || 0}
          subtitle={
            donor?.lastDonationDate
              ? `Last: ${formatDate(donor.lastDonationDate)}`
              : 'No donations recorded yet'
          }
          icon={Calendar}
          accent="navy"
        />
        <StatCard
          title="Matching Alerts"
          value={
            requests.filter(
              (r) =>
                r.myResponse === 'notified' &&
                !['Fulfilled', 'Rejected', 'Cancelled'].includes(r.requestStatus)
            ).length
          }
          subtitle={`${unreadCount} unread notifications`}
          icon={Bell}
          accent="amber"
        />
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#D62828]" />
            <h3 className="text-base font-bold text-[#14213D]">Recent Incoming Blood Requests</h3>
          </div>
          <Link to="/dashboard/donor/requests" className="text-xs font-semibold text-[#D62828] hover:underline">
            Manage All Requests →
          </Link>
        </div>

        {requests.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No matching requests in your area right now.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {requests.slice(0, 5).map((r) => (
              <div key={r._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <BloodGroupBadge group={r.bloodGroup} />
                  <div>
                    <p className="text-sm font-bold text-[#14213D]">
                      {r.requestCode} — {r.hospitalName} ({r.city})
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.componentType} · {r.requiredUnits} unit(s) · Needed by {formatDate(r.requiredDate)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={r.urgencyLevel} />
                  <StatusBadge status={r.myResponse} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
