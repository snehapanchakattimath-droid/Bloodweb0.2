import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navigation } from 'lucide-react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { RequestSmsPanel } from '../../components/RequestSmsPanel';
import { requestService } from '../../services';
import { formatDate, getApiErrorMessage } from '../../utils/formatters';

export default function HospitalRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = async () => {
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
    load();
  }, []);

  const handleStatus = async (id, status) => {
    setBusyId(id);
    setError('');
    try {
      if (status === 'Cancelled') {
        await requestService.cancel(id, 'Cancelled by hospital');
      } else {
        await requestService.updateStatus(id, { status });
      }
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading hospital requests..." />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Manage Blood Requests</h2>
        <p className="text-sm text-slate-500">
          Track active institutional requests and coordinate fulfillment.
        </p>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {requests.length === 0 ? (
        <EmptyState title="No active requests" description="Active hospital requests will appear here." />
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <div key={r._id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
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
                    {r.componentType} · {r.requiredUnits} unit(s) · Needed {formatDate(r.requiredDate)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link to={`/track/${r._id}`} className="btn-primary py-1.5 px-3 text-xs">
                  <Navigation className="h-3.5 w-3.5" /> Track Live
                </Link>
                {r.status === 'Pending' && (
                  <button
                    type="button"
                    disabled={busyId === r._id}
                    onClick={() => handleStatus(r._id, 'Under Review')}
                    className="btn-outline py-1.5 px-3 text-xs"
                  >
                    Mark Under Review
                  </button>
                )}
                {['Pending', 'Under Review', 'Approved'].includes(r.status) && (
                  <button
                    type="button"
                    disabled={busyId === r._id}
                    onClick={() => handleStatus(r._id, 'Cancelled')}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Cancel Request
                  </button>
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
