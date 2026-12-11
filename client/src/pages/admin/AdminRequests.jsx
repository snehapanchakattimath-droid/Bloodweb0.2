import { useEffect, useState } from 'react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { RequestSmsPanel } from '../../components/RequestSmsPanel';
import { requestService } from '../../services';
import { REQUEST_STATUSES } from '../../utils/constants';
import { formatDate, getApiErrorMessage } from '../../utils/formatters';

export default function AdminRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [rejectNotes, setRejectNotes] = useState({});
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await requestService.list({
        limit: 50,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setRequests(data.requests || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleStatusChange = async (id, status) => {
    setError('');
    try {
      await requestService.updateStatus(id, {
        status,
        ...(status === 'Rejected'
          ? { rejectionReason: rejectNotes[id] || 'Request rejected by administrator' }
          : {}),
      });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Blood Request Management</h2>
          <p className="text-sm text-slate-500">
            Review incoming requests, approve or reject with reasons, and fulfill from verified stock.
          </p>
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

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {loading ? (
        <LoadingSpinner label="Loading blood requests..." />
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <div key={r._id} className="card space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <BloodGroupBadge group={r.bloodGroup} size="lg" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#14213D]">
                        {r.requestCode} — {r.patientName}
                      </h3>
                      <PriorityBadge priority={r.urgencyLevel} />
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      {r.componentType} · {r.requiredUnits} unit(s) · {r.hospitalName} ({r.city})
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Needed by {formatDate(r.requiredDate)} · Requester: {r.requesterRole} ·
                      Phone: {r.contactPhone}
                    </p>
                    {r.rejectionReason && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        Rejection Reason: {r.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                {!['Fulfilled', 'Rejected', 'Cancelled'].includes(r.status) && (
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex flex-wrap gap-2">
                      {r.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(r._id, 'Under Review')}
                          className="btn-outline py-1 px-2.5 text-xs"
                        >
                          Review
                        </button>
                      )}
                      {['Pending', 'Under Review'].includes(r.status) && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(r._id, 'Approved')}
                          className="btn-navy py-1 px-2.5 text-xs"
                        >
                          Approve
                        </button>
                      )}
                      {r.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(r._id, 'Processing')}
                          className="btn-outline py-1 px-2.5 text-xs"
                        >
                          Processing
                        </button>
                      )}
                      {['Approved', 'Processing'].includes(r.status) && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(r._id, 'Fulfilled')}
                          className="btn-primary py-1 px-2.5 text-xs"
                        >
                          Fulfill &amp; Issue Stock
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Rejection reason..."
                        value={rejectNotes[r._id] || ''}
                        onChange={(e) =>
                          setRejectNotes({ ...rejectNotes, [r._id]: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleStatusChange(r._id, 'Rejected')}
                        className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <RequestSmsPanel request={r} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
