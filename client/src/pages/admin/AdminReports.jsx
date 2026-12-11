import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BloodGroupBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { adminService } from '../../services';
import { BLOOD_GROUPS } from '../../utils/constants';

export default function AdminReports() {
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [city, setCity] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminService.getReports({
        ...(city ? { city } : {}),
        ...(bloodGroup ? { bloodGroup } : {}),
      });
      setReports(data);
    } catch {
      setError('Unable to generate live reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloodGroup]);

  if (loading) return <LoadingSpinner label="Generating live reports..." />;
  if (error) return <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Analytics &amp; Shortage Reports</h2>
          <p className="text-sm text-slate-500">
            Live inventory, monthly request trends, donations, user stats, and shortages.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadReports();
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            placeholder="Filter by city..."
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="input-field w-40"
          />
          <select
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
            className="input-field w-36"
          >
            <option value="">All Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary text-xs">
            Apply
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="mb-4 text-base font-bold text-[#14213D]">Monthly Blood Requests</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={reports?.monthlyRequests || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="total" name="Total" stroke="#14213D" strokeWidth={2} />
                <Line type="monotone" dataKey="fulfilled" name="Fulfilled" stroke="#10B981" strokeWidth={2} />
                <Line type="monotone" dataKey="emergency" name="Emergency" stroke="#D62828" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="mb-4 text-base font-bold text-[#14213D]">User Statistics by Role</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reports?.userStatistics || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="role" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="active" name="Active" fill="#14213D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="suspended" name="Suspended" fill="#D62828" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="mb-3 text-base font-bold text-[#14213D]">Blood Shortage Report</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Group</th>
                  <th className="px-3 py-2">Units Available</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reports?.shortageReport || []).map((row) => (
                  <tr key={row.bloodGroup}>
                    <td className="px-3 py-2.5">
                      <BloodGroupBadge group={row.bloodGroup} size="sm" />
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#14213D]">{row.unitsAvailable}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          row.shortageLevel === 'Critical Shortage'
                            ? 'bg-red-100 text-red-700'
                            : row.shortageLevel === 'Low Stock'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {row.shortageLevel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="mb-1 text-base font-bold text-[#14213D]">Inventory Breakdown</h3>
          <p className="mb-3 text-xs text-slate-500">
            Expiring within 7 days: <strong>{reports?.inventoryReport?.expiringSoonBatches || 0}</strong>{' '}
            batches · Expired batches: <strong>{reports?.inventoryReport?.expiredBatches || 0}</strong>
          </p>
          <div className="max-h-72 overflow-y-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Blood Group</th>
                  <th className="px-3 py-2">Component</th>
                  <th className="px-3 py-2">Units</th>
                  <th className="px-3 py-2">Batches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reports?.inventoryReport?.breakdown || []).map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2 font-bold text-[#D62828]">{item.bloodGroup}</td>
                    <td className="px-3 py-2 text-slate-700">{item.componentType}</td>
                    <td className="px-3 py-2 font-bold text-[#14213D]">{item.totalUnits}</td>
                    <td className="px-3 py-2 text-slate-500">{item.batches}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
