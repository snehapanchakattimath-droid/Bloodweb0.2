import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckCircle2,
  ClipboardList,
  Droplet,
  HeartHandshake,
  Hospital as HospitalIcon,
  Siren,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatCard } from '../../components/StatCard';
import { adminService } from '../../services';
import { formatDate } from '../../utils/formatters';

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getDashboard()
      .then(setData)
      .catch(() => setError('Unable to load admin analytics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading admin analytics..." />;
  if (error) return <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-[#14213D]">System Overview</h2>
        <p className="text-sm text-slate-500">
          Real-time metrics aggregated directly from MongoDB collections.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Registered Users" value={kpis.totalUsers} icon={Users} accent="navy" />
        <StatCard title="Donors" value={kpis.totalDonors} icon={HeartHandshake} accent="red" />
        <StatCard title="Patients" value={kpis.totalPatients} icon={Activity} accent="navy" />
        <StatCard
          title="Hospitals"
          value={kpis.totalHospitals}
          subtitle={`${kpis.verifiedHospitals || 0} verified`}
          icon={HospitalIcon}
          accent="emerald"
        />
        <StatCard
          title="Blood Banks"
          value={kpis.totalBloodBanks}
          subtitle={`${kpis.verifiedBloodBanks || 0} active & verified`}
          icon={Building2}
          accent="navy"
        />
        <StatCard
          title="Available Units"
          value={kpis.availableBloodUnits}
          subtitle="Non-expired verified stock"
          icon={Droplet}
          accent="red"
        />
        <StatCard
          title="Pending Requests"
          value={kpis.pendingRequests}
          icon={ClipboardList}
          accent="amber"
        />
        <StatCard
          title="Completed / Emergency"
          value={`${kpis.completedRequests || 0} / ${kpis.emergencyRequests || 0}`}
          subtitle="Fulfilled vs Emergency total"
          icon={Siren}
          accent="emerald"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-7">
          <h3 className="text-base font-bold text-[#14213D]">Available Units by Blood Group</h3>
          <p className="mb-4 text-xs text-slate-500">Verified, non-expired inventory across blood banks</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.inventoryByBloodGroup || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="bloodGroup" tick={{ fontSize: 12, fill: '#14213D' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="units" name="Available Units" fill="#D62828" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-[#14213D]">Latest Requests</h3>
            <Link to="/dashboard/admin/requests" className="text-xs font-semibold text-[#D62828] hover:underline">
              Manage All →
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {(data?.recentRequests || []).map((r) => (
              <div key={r._id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-2.5">
                  <BloodGroupBadge group={r.bloodGroup} size="sm" />
                  <div>
                    <p className="text-xs font-bold text-[#14213D]">
                      {r.requestCode} · {r.patientName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {r.city} · {r.requiredUnits}u · {formatDate(r.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <PriorityBadge priority={r.urgencyLevel} />
                  <StatusBadge status={r.status} />
                </div>
              </div>
            ))}
            {!data?.recentRequests?.length && (
              <p className="py-8 text-center text-xs text-slate-500">No blood requests yet.</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link to="/dashboard/admin/hospitals" className="card flex items-center gap-3 p-4 hover:border-[#D62828]/40">
          <CheckCircle2 className="h-5 w-5 text-[#D62828]" />
          <span className="text-sm font-semibold text-[#14213D]">Verify Pending Hospitals</span>
        </Link>
        <Link to="/dashboard/admin/inventory" className="card flex items-center gap-3 p-4 hover:border-[#D62828]/40">
          <Droplet className="h-5 w-5 text-[#D62828]" />
          <span className="text-sm font-semibold text-[#14213D]">Manage Blood Inventory</span>
        </Link>
        <Link to="/dashboard/admin/reports" className="card flex items-center gap-3 p-4 hover:border-[#D62828]/40">
          <Activity className="h-5 w-5 text-[#D62828]" />
          <span className="text-sm font-semibold text-[#14213D]">View Shortage &amp; Analytics Reports</span>
        </Link>
      </div>
    </div>
  );
}
