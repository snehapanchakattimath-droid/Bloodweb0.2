import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { donorService } from '../../services';
import { formatDate, getApiErrorMessage } from '../../utils/formatters';

export default function DonorRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shareConsent, setShareConsent] = useState({});
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState('');

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await donorService.getIncomingRequests();
      setRequests(data.requests || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleRespond = async (requestId, response) => {
    setBusyId(requestId);
    setFeedback('');
    try {
      await donorService.respondToRequest(requestId, {
        response,
        shareContactWithRequester: Boolean(shareConsent[requestId]),
      });
      setFeedback(`Request ${response} successfully.`);
      await fetchRequests();
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading matching blood requests..." />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Incoming Blood Requests</h2>
        <p className="text-sm text-slate-500">
          Requests matched to your blood group and city. You control whether to share your contact info.
        </p>
      </div>

      {feedback && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm font-medium text-[#14213D]">
          {feedback}
        </div>
      )}

      {requests.length === 0 ? (
        <EmptyState
          title="No incoming requests"
          description="When a hospital or patient needs your blood group in your city, requests will appear here."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((r) => {
            const canRespond =
              r.myResponse === 'notified' &&
              !['Fulfilled', 'Rejected', 'Cancelled'].includes(r.requestStatus);

            return (
              <div key={r._id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <BloodGroupBadge group={r.bloodGroup} size="lg" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#14213D]">{r.requestCode}</h3>
                        <PriorityBadge priority={r.urgencyLevel} />
                        <StatusBadge status={r.myResponse} />
                      </div>
                      <p className="mt-1 text-sm text-slate-700">
                        {r.hospitalName} ({r.city}) · {r.componentType} ·{' '}
                        <strong>{r.requiredUnits} unit(s)</strong>
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Required by: {formatDate(r.requiredDate)} · Request status:{' '}
                        <strong>{r.requestStatus}</strong>
                      </p>
                    </div>
                  </div>

                  {canRespond && (
                    <div className="flex flex-col items-end gap-2">
                      <label className="flex items-center gap-2 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={Boolean(shareConsent[r._id])}
                          onChange={(e) =>
                            setShareConsent({ ...shareConsent, [r._id]: e.target.checked })
                          }
                          className="rounded"
                        />
                        Share my contact details if I accept
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() => handleRespond(r._id, 'accepted')}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() => handleRespond(r._id, 'declined')}
                          className="btn-outline py-1.5 px-3 text-xs"
                        >
                          <X className="h-3.5 w-3.5" /> Decline
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
