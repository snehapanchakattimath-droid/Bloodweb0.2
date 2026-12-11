import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  PlusCircle,
  ShieldAlert,
  Siren,
  Users,
} from 'lucide-react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatCard } from '../../components/StatCard';
import { hospitalService } from '../../services';
import { formatDate } from '../../utils/formatters';

export default function HospitalOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    hospitalService
      .getOverview()
      .then(setData)
      .catch(() => setError('Unable to load hospital portal overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading hospital portal..." />;
  if (error) return <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  const hospital = data?.hospital;
  const stats = data?.stats || {};
  const isVerified = hospital?.verificationStatus === 'verified';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-extrabold text-[#14213D]">
              {hospital?.hospitalName || 'Hospital Portal'}
            </h2>
            <StatusBadge status={hospital?.verificationStatus || 'pending'} />
          </div>
          <p className="text-sm text-slate-500">
            Reg #: {hospital?.registrationNumber} · {hospital?.city}
          </p>
        </div>

        {isVerified && (
          <Link to="/dashboard/hospital/create-request" className="btn-primary text-xs">
            <PlusCircle className="h-4 w-4" /> New Institutional Request
          </Link>
        )}
      </div>

      {!isVerified && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">
              Hospital Verification Status: {hospital?.verificationStatus?.toUpperCase()}
            </p>
            <p className="mt-0.5 text-xs">
              Only verified hospital accounts can submit institutional blood requests. You can
              update your facility profile and staff roster while an administrator reviews your
              credentials.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Requests" value={stats.totalRequests} icon={ClipboardList} accent="navy" />
        <StatCard title="Pending / Active" value={stats.pendingRequests} icon={Clock} accent="amber" />
        <StatCard title="Fulfilled" value={stats.fulfilledRequests} icon={CheckCircle2} accent="emerald" />
        <StatCard
          title="Authorized Staff"
          value={stats.activeStaffCount}
          subtitle={`${stats.emergencyRequests || 0} emergency cases`}
          icon={Users}
          accent="red"
        />
      </div>

      {hospital?.linkedBloodBankId && (
        <div className="card flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Building2 className="h-5 w-5 text-[#D62828]" />
            <div>
              <p className="text-sm font-bold text-[#14213D]">
                Linked Blood Bank: {hospital.linkedBloodBankId.name}
              </p>
              <p className="text-xs text-slate-500">{hospital.linkedBloodBankId.city}</p>
            </div>
          </div>
          <Link to="/dashboard/hospital/inventory" className="btn-outline py-1.5 px-3 text-xs">
            Manage &amp; Search Stock
          </Link>
        </div>
      )}

      <div className="card p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Siren className="h-5 w-5 text-[#D62828]" />
            <h3 className="text-base font-bold text-[#14213D]">Recent Hospital Requests</h3>
          </div>
          <Link
            to="/dashboard/hospital/requests"
            className="text-xs font-semibold text-[#D62828] hover:underline"
          >
            Manage Requests →
          </Link>
        </div>

        {!data?.recentRequests?.length ? (
          <p className="py-8 text-center text-sm text-slate-500">No requests yet.</p>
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
                      {r.componentType} · {r.requiredUnits} unit(s) · {formatDate(r.createdAt)}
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
    </div>
  );
}
