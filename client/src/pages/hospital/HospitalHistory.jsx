import { useEffect, useState } from 'react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { requestService } from '../../services';
import { REQUEST_STATUSES } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

export default function HospitalHistory() {
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    requestService
      .list({ limit: 50, ...(statusFilter ? { status: statusFilter } : {}) })
      .then((res) => setRequests(res.requests || []))
      .catch(() => setError('Unable to load hospital request history.'))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  return (
    <div className="space-y-5">
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Hospital Request History</h2>
          <p className="text-sm text-slate-500">Audit log of all requests associated with your hospital.</p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-48"
        >
          <option value="">All Statuses</option>
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading hospital history..." />
      ) : requests.length === 0 ? (
        <EmptyState title="No history found" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Patient / Ward</th>
                <th className="px-4 py-3">Blood</th>
                <th className="px-4 py-3">Urgency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((r) => (
                <tr key={r._id}>
                  <td className="px-4 py-3 font-semibold text-[#14213D]">{r.requestCode}</td>
                  <td className="px-4 py-3">{r.patientName}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <BloodGroupBadge group={r.bloodGroup} size="sm" />
                      <span className="text-xs text-slate-600">
                        {r.componentType} ({r.requiredUnits}u)
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={r.urgencyLevel} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
