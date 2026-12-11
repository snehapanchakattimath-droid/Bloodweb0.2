import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Navigation, XCircle } from 'lucide-react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { requestService } from '../../services';
import { formatDate, formatDateTime, getApiErrorMessage } from '../../utils/formatters';

export default function PatientTrackRequests() {
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await requestService.list({ limit: 50 });
      setRequests(
        (data.requests || []).filter((r) =>
          ['Pending', 'Under Review', 'Approved', 'Processing'].includes(r.status)
        )
      );
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const viewDetails = async (id) => {
    try {
      const data = await requestService.getById(id);
      setSelected(data.request);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleCancel = async (id) => {
    setBusyId(id);
    setError('');
    try {
      await requestService.cancel(id, 'Cancelled by patient');
      if (selected?._id === id) setSelected(null);
      await loadRequests();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading active requests..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Track Active Requests</h2>
        <p className="text-sm text-slate-500">
          Monitor approval progress, matched blood banks, and donor responses.
        </p>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {requests.length === 0 ? (
        <EmptyState
          title="No active requests"
          description="Any pending, under review, approved, or processing requests appear here."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <div key={r._id} className="card p-5">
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
                    <p className="mt-1 text-xs text-slate-500">
                      Needed by {formatDate(r.requiredDate)} · Matched Blood Banks:{' '}
                      {r.matchedBloodBankIds?.length || 0}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/track/${r._id}`}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Track Live
                  </Link>
                  <button
                    type="button"
                    onClick={() => viewDetails(r._id)}
                    className="btn-outline py-1.5 px-3 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" /> Details
                  </button>
                  {['Pending', 'Under Review', 'Approved'].includes(r.status) && (
                    <button
                      type="button"
                      disabled={busyId === r._id}
                      onClick={() => handleCancel(r._id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="card space-y-4 border-[#14213D]/20 p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-[#14213D]">
              Request Timeline &amp; Matching — {selected.requestCode}
            </h3>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-xs font-semibold text-slate-500 hover:text-[#14213D]"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Status History
              </h4>
              <ul className="space-y-2 text-xs">
                {(selected.statusHistory || []).map((h, i) => (
                  <li key={i} className="rounded-lg bg-slate-50 p-2.5">
                    <span className="font-bold text-[#14213D]">{h.status}</span> —{' '}
                    <span className="text-slate-600">{h.note}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-400">
                      {formatDateTime(h.changedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Matched Donors ({selected.donorResponses?.length || 0})
              </h4>
              {!selected.donorResponses?.length ? (
                <p className="text-xs text-slate-500">No donors matched yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {selected.donorResponses.map((d, i) => (
                    <li key={i} className="flex items-center justify-between rounded-lg bg-slate-50 p-2.5">
                      <div>
                        <p className="font-semibold text-[#14213D]">{d.donorName}</p>
                        <p className="text-slate-500">
                          {d.donorPhone
                            ? `Contact: ${d.donorPhone}`
                            : 'Contact protected until donor consents'}
                        </p>
                      </div>
                      <StatusBadge status={d.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
