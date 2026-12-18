import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, MapPin, Navigation, Radio, X } from 'lucide-react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { useLiveTracking } from '../../context/LiveTrackingContext';
import { useNotifications } from '../../hooks/useNotifications';
import { donorService, trackingService } from '../../services';
import { formatDate, getApiErrorMessage } from '../../utils/formatters';

export default function DonorRequests() {
  const { activeSharing, startSharing, stopSharing } = useLiveTracking() || {};
  const { notifications, markRead, fetchNotifications } = useNotifications();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shareConsent, setShareConsent] = useState({});
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState('');
  const [acceptModalReq, setAcceptModalReq] = useState(null);

  const fetchRequests = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await donorService.getIncomingRequests();
      setRequests(data.requests || []);
    } catch {
      if (!silent) setFeedback('Unable to load incoming blood requests.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests(false);
  }, [fetchRequests]);

  const latestRelevantNotifKey = notifications
    .filter((n) =>
      ['NEW_REQUEST', 'matching_request', 'REQUEST_FULFILLED', 'request_status'].includes(n.type)
    )
    .slice(0, 5)
    .map((n) => `${n._id}:${n.action_status || ''}`)
    .join('|');
  useEffect(() => {
    if (latestRelevantNotifKey) {
      fetchRequests(true);
    }
  }, [fetchRequests, latestRelevantNotifKey]);

  useEffect(() => {
    const handleFocus = () => fetchRequests(true);
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchRequests]);

  const handleDecline = async (requestId) => {
    setBusyId(requestId);
    setFeedback('');
    try {
      await donorService.respondToRequest(requestId, {
        response: 'declined',
        shareContactWithRequester: false,
      });
      setFeedback('Request declined.');
      await Promise.all([fetchRequests(), fetchNotifications()]);
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  const handleConfirmAccept = async (withSharing) => {
    if (!acceptModalReq) return;
    const targetReq = acceptModalReq;
    setBusyId(targetReq._id);
    setFeedback('');

    try {
      await donorService.respondToRequest(targetReq._id, {
        response: 'accepted',
        shareContactWithRequester: Boolean(shareConsent[targetReq._id]),
        shareLocation: withSharing,
        locationPermissionStatus: withSharing ? 'shared' : 'declined',
      });

      setAcceptModalReq(null);
      if (withSharing) {
        startSharing?.({
          requestId: targetReq._id,
          requestCode: targetReq.requestCode,
          hospitalName: targetReq.hospitalName,
          status: 'accepted',
        });
        setFeedback('Request accepted! Live location sharing started.');
      } else {
        setFeedback('Request accepted without sharing live location.');
      }
      await Promise.all([fetchRequests(), fetchNotifications()]);
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
      setAcceptModalReq(null);
    } finally {
      setBusyId('');
    }
  };

  const handleResumeSharing = async (reqItem) => {
    setBusyId(reqItem._id);
    setFeedback('');
    try {
      await trackingService.updateSharing(reqItem._id, {
        sharing: true,
        permissionChoice: 'shared',
      });
      startSharing?.({
        requestId: reqItem._id,
        requestCode: reqItem.requestCode,
        hospitalName: reqItem.hospitalName,
        status: reqItem.trackingSession?.status || 'accepted',
      });
      await fetchRequests();
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  const recipientLabel = acceptModalReq
    ? acceptModalReq.requesterRole === 'hospital'
      ? acceptModalReq.hospitalName
      : `${acceptModalReq.patientFirstName} (${acceptModalReq.hospitalName})`
    : '';

  const unreadRequestAlerts = notifications.filter(
    (n) =>
      ['NEW_REQUEST', 'matching_request'].includes(n.type) &&
      !(n.isRead || n.is_read)
  );

  if (loading) return <LoadingSpinner label="Loading matching blood requests..." />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Incoming Blood Requests</h2>
        <p className="text-sm text-slate-500">
          Requests matched to your blood group and city. You control whether to share your contact info or live location.
        </p>
      </div>

      {unreadRequestAlerts.length > 0 && (
        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/70 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#D62828]">
            <Bell className="h-4 w-4" />
            <span>
              {unreadRequestAlerts.length} New Blood Request Notification
              {unreadRequestAlerts.length > 1 ? 's' : ''}
            </span>
          </div>
          <div className="space-y-2">
            {unreadRequestAlerts.slice(0, 5).map((alertItem) => (
              <div
                key={alertItem._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-100 bg-white px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#14213D]">{alertItem.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{alertItem.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => markRead(alertItem._id)}
                  className="btn-outline shrink-0 py-1 px-2.5 text-xs"
                >
                  Mark Read
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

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
            const isClosedRequest = ['Fulfilled', 'Rejected', 'Cancelled'].includes(
              r.requestStatus
            );
            const canRespond = r.myResponse === 'notified' && !isClosedRequest;
            const isAccepted = r.myResponse === 'accepted';
            const canCompleteAccept = isAccepted && !r.trackingSession && !isClosedRequest;
            const trackStatus = r.trackingSession?.status;
            const isSharingThis =
              activeSharing?.requestId === r._id || Boolean(r.trackingSession?.sharing);
            const isTrackActive =
              isAccepted && !['completed', 'cancelled'].includes(trackStatus);

            return (
              <div key={r._id} className="card p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <BloodGroupBadge group={r.bloodGroup} size="lg" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#14213D]">{r.requestCode}</h3>
                        <PriorityBadge priority={r.urgencyLevel} />
                        <StatusBadge status={r.myResponse} />
                        {trackStatus && (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                            Trip: {trackStatus.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-700">
                        {r.patientFirstName ? (
                          <>
                            Patient: <strong>{r.patientFirstName}</strong> ·{' '}
                          </>
                        ) : null}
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
                    <div className="flex flex-col gap-2 sm:items-end">
                      <label className="flex items-center gap-2 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={Boolean(shareConsent[r._id])}
                          onChange={(e) =>
                            setShareConsent({ ...shareConsent, [r._id]: e.target.checked })
                          }
                          className="rounded"
                        />
                        Share my phone number if I accept
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() => setAcceptModalReq(r)}
                          className="btn-primary py-2 px-3.5 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() => handleDecline(r._id)}
                          className="btn-outline py-2 px-3.5 text-xs"
                        >
                          <X className="h-3.5 w-3.5" /> Decline
                        </button>
                      </div>
                    </div>
                  )}

                  {isAccepted && (
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      {canCompleteAccept && (
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() => setAcceptModalReq(r)}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> Complete Acceptance
                        </button>
                      )}
                      <Link
                        to={`/track/${r._id}`}
                        className="btn-outline py-1.5 px-3 text-xs"
                      >
                        <Navigation className="h-3.5 w-3.5" /> Live Trip
                      </Link>
                      {isTrackActive && isSharingThis && (
                        <button
                          type="button"
                          onClick={() => stopSharing?.('revoked').then(fetchRequests)}
                          className="rounded-lg bg-[#D62828] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#b82020]"
                        >
                          <Radio className="mr-1 inline h-3.5 w-3.5" /> Stop sharing
                        </button>
                      )}
                      {isTrackActive &&
                        !isSharingThis &&
                        ['accepted', 'on_the_way'].includes(trackStatus) && (
                          <button
                            type="button"
                            disabled={busyId === r._id}
                            onClick={() => handleResumeSharing(r)}
                            className="btn-primary py-1.5 px-3 text-xs"
                          >
                            <MapPin className="h-3.5 w-3.5" /> Share live location
                          </button>
                        )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {acceptModalReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-location-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-50 text-[#D62828]">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="share-location-modal-title"
                  className="text-base font-bold text-[#14213D]"
                >
                  Share your live location with {recipientLabel} until you arrive?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Only your first name and live trip progress are shown. Your home address is never
                  shared, and location data is deleted automatically once the trip ends.
                </p>
              </div>
            </div>

            <label className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(shareConsent[acceptModalReq._id])}
                onChange={(e) =>
                  setShareConsent({
                    ...shareConsent,
                    [acceptModalReq._id]: e.target.checked,
                  })
                }
                className="rounded"
              />
              Also allow calling my phone number for coordination
            </label>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row-reverse">
              <button
                type="button"
                disabled={busyId === acceptModalReq._id}
                onClick={() => handleConfirmAccept(true)}
                className="btn-primary w-full justify-center py-2.5 text-xs sm:w-auto"
              >
                <Navigation className="h-3.5 w-3.5" />
                {busyId === acceptModalReq._id ? 'Confirming...' : 'Share live location'}
              </button>
              <button
                type="button"
                disabled={busyId === acceptModalReq._id}
                onClick={() => handleConfirmAccept(false)}
                className="btn-outline w-full justify-center py-2.5 text-xs sm:w-auto"
              >
                Accept without sharing
              </button>
            </div>

            <button
              type="button"
              disabled={busyId === acceptModalReq._id}
              onClick={() => setAcceptModalReq(null)}
              className="mt-3 w-full text-center text-xs font-semibold text-slate-400 hover:text-slate-600"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
