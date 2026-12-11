import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Droplet,
  MapPin,
  Navigation,
  Phone,
  Radio,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BloodGroupBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { LiveTrackingMap } from '../../components/tracking/LiveTrackingMap';
import { TrackingTimeline } from '../../components/tracking/TrackingTimeline';
import { useLiveTracking } from '../../context/LiveTrackingContext';
import { useAuth } from '../../hooks/useAuth';
import { trackingService } from '../../services';
import { getStoredToken } from '../../services/api';
import { ROLE_DASHBOARD_PATHS } from '../../utils/constants';
import { getApiErrorMessage } from '../../utils/formatters';

function formatDistance(meters) {
  if (meters === null || meters === undefined) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatUpdatedAgo(lastUpdateAt, nowMs) {
  if (!lastUpdateAt) return 'waiting for GPS';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(lastUpdateAt).getTime()) / 1000));
  if (diffSec < 60) return `updated ${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  return `updated ${mins}m ago`;
}

export default function TrackRequestPage() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { activeSharing, startSharing, stopSharing } = useLiveTracking() || {};

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [forbiddenMsg, setForbiddenMsg] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [routeMetrics, setRouteMetrics] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());

  const socketConnectedRef = useRef(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await trackingService.getSession(requestId);
      setData(res);
      setError('');
      setForbiddenMsg('');
    } catch (err) {
      if (err?.response?.status === 403) {
        setForbiddenMsg(getApiErrorMessage(err, 'You do not have access to this tracking session.'));
      } else {
        setError(getApiErrorMessage(err, 'Unable to load tracking session.'));
      }
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    setLoading(true);
    loadSession();
  }, [loadSession]);

  // 1-second relative clock for "updated Xs ago" & 60s stale check
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Socket.IO real-time room + 5-second polling fallback
  useEffect(() => {
    const token = getStoredToken();
    if (!token || !requestId) return undefined;

    const socket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      socketConnectedRef.current = true;
      setSocketConnected(true);
      socket.emit('join:track', requestId);
    });

    socket.on('disconnect', () => {
      socketConnectedRef.current = false;
      setSocketConnected(false);
    });

    socket.on('tracking:update', (payload) => {
      if (payload?.request?._id === requestId || payload?.session?.request_id === requestId) {
        setData((prev) => ({
          ...prev,
          ...payload,
          viewerRole: prev?.viewerRole || payload.viewerRole,
        }));
      }
    });

    const pollInterval = setInterval(() => {
      if (!socketConnectedRef.current) {
        loadSession();
      }
    }, 5000);

    return () => {
      clearInterval(pollInterval);
      socket.emit('leave:track', requestId);
      socket.disconnect();
    };
  }, [loadSession, requestId]);

  const session = data?.session || null;
  const request = data?.request || null;
  const viewerRole = data?.viewerRole || user?.role;
  const dashboardPath = ROLE_DASHBOARD_PATHS[user?.role] || '/';

  const isStale = useMemo(() => {
    if (!session?.sharing) return false;
    if (['arrived', 'completed', 'cancelled'].includes(session.status)) return false;
    const referenceTime = session.last_update_at || session.started_at;
    if (!referenceTime) return false;
    return nowMs - new Date(referenceTime).getTime() >= 60000;
  }, [nowMs, session]);

  const effectiveDistance = routeMetrics?.distanceMeters ?? session?.distance_meters ?? null;
  const effectiveEta =
    session?.status === 'arrived'
      ? 0
      : (routeMetrics?.etaMinutes ?? session?.eta_minutes ?? null);

  const handleStatusUpdate = async (nextStatus) => {
    setActionBusy(true);
    setError('');
    try {
      const updated = await trackingService.updateStatus(requestId, nextStatus);
      setData((prev) => ({ ...prev, ...updated }));
      if (['completed', 'cancelled'].includes(nextStatus) && activeSharing?.requestId === requestId) {
        await stopSharing?.('revoked');
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update tracking status.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleDonorSharing = async (enable) => {
    setActionBusy(true);
    setError('');
    try {
      if (enable) {
        await trackingService.updateSharing(requestId, {
          sharing: true,
          permissionChoice: 'shared',
        });
        startSharing?.({
          requestId,
          requestCode: request?.requestCode,
          hospitalName: request?.hospitalName,
          status: session?.status || 'accepted',
        });
      } else {
        await stopSharing?.('revoked');
      }
      await loadSession();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update sharing status.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Loading live donor tracker..." />
      </div>
    );
  }

  if (forbiddenMsg) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="card max-w-md p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-[#14213D]">Access Denied (403)</h2>
          <p className="mt-2 text-sm text-slate-600">{forbiddenMsg}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={dashboardPath} className="btn-outline">
              Go to My Dashboard
            </Link>
            <button type="button" onClick={handleSwitchAccount} className="btn-primary">
              Switch account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error && !request) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="card max-w-md p-8 text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-4 text-lg font-bold text-[#14213D]">Tracking Unavailable</h2>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <Link to={dashboardPath} className="btn-primary mt-6 inline-flex">
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isTerminal = ['completed', 'cancelled'].includes(session?.status);
  const canDonorAct = viewerRole === 'donor' && session && !isTerminal;
  const canRequesterComplete =
    (viewerRole === 'patient' || viewerRole === 'hospital') &&
    session &&
    ['accepted', 'on_the_way', 'arrived'].includes(session.status);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to={dashboardPath}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#14213D] hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
            </Link>
            <div>
              <h1 className="text-sm font-extrabold text-[#14213D] sm:text-base">
                Live Donor Tracking
              </h1>
              <p className="text-[11px] text-slate-500">{request?.requestCode}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                socketConnected
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {socketConnected ? (
                <>
                  <Wifi className="h-3 w-3" /> Live
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" /> Polling 5s
                </>
              )}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Donor persistent banner if viewing own tracking page while sharing */}
        {viewerRole === 'donor' && session?.sharing && !isTerminal && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
            <div className="flex items-center gap-2 font-bold">
              <Radio className="h-4 w-4 text-emerald-600" />
              <span>Sharing live location</span>
            </div>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => handleToggleDonorSharing(false)}
              className="rounded-lg bg-[#D62828] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#b82020]"
            >
              Stop sharing
            </button>
          </div>
        )}

        {/* Request Header Summary */}
        <div className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <BloodGroupBadge group={request?.bloodGroup} size="lg" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold text-[#14213D]">
                    {request?.hospitalName}
                  </h2>
                  <PriorityBadge priority={request?.urgencyLevel} />
                  <StatusBadge status={session?.status || request?.status} />
                </div>
                <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                  {request?.componentType} · {request?.requiredUnits} unit(s) · {request?.city}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {canDonorAct && session.status === 'accepted' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleStatusUpdate('on_the_way')}
                  className="btn-outline py-2 px-3 text-xs"
                >
                  <Navigation className="h-3.5 w-3.5" /> Mark On the Way
                </button>
              )}
              {canDonorAct && ['accepted', 'on_the_way'].includes(session.status) && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleStatusUpdate('arrived')}
                  className="btn-navy py-2 px-3 text-xs"
                >
                  <MapPin className="h-3.5 w-3.5" /> Mark Arrived
                </button>
              )}
              {canDonorAct &&
                !session.sharing &&
                ['accepted', 'on_the_way'].includes(session.status) && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleToggleDonorSharing(true)}
                    className="btn-primary py-2 px-3 text-xs"
                  >
                    <Radio className="h-3.5 w-3.5" /> Share live location
                  </button>
                )}
              {canRequesterComplete && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleStatusUpdate('completed')}
                  className="btn-primary py-2 px-4 text-xs"
                >
                  <CheckCircle2 className="h-4 w-4" /> Mark Donation Completed
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Responsive Grid: Map + Donor Card + Timeline */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Donor Details + Map */}
          <div className="space-y-5 lg:col-span-7">
            {/* Donor Info & Live Metrics Card */}
            {session ? (
              <div className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-[#D62828]">
                      <Droplet className="h-5 w-5 fill-current" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-base font-bold text-[#14213D]">
                          {session.donor?.firstName || 'Donor'}
                        </p>
                        <BloodGroupBadge group={session.donor?.bloodGroup || request?.bloodGroup} />
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {session.sharing
                            ? formatUpdatedAgo(session.last_update_at, nowMs)
                            : 'Live location sharing off'}
                        </span>
                      </p>
                    </div>
                  </div>

                  {session.donor?.consentedPhone && session.donor?.phone && (
                    <a
                      href={`tel:${session.donor.phone}`}
                      className="btn-primary py-2 px-4 text-xs"
                    >
                      <Phone className="h-3.5 w-3.5" /> Call {session.donor.firstName}
                    </a>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-center">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Distance
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-[#14213D] sm:text-base">
                      {session.sharing ? formatDistance(effectiveDistance) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      ETA
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-[#14213D] sm:text-base">
                      {session.status === 'arrived'
                        ? 'Arrived'
                        : session.sharing && effectiveEta !== null
                          ? `${effectiveEta} min`
                          : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Status
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold capitalize text-[#D62828] sm:text-base">
                      {session.status.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card p-5 text-sm text-slate-600">
                <p className="font-bold text-[#14213D]">Waiting for a donor to accept</p>
                <p className="mt-1 text-xs text-slate-500">
                  Compatible donors in {request?.city} have been alerted. This page will update
                  automatically as soon as a donor accepts.
                </p>
              </div>
            )}

            {/* Map Panel */}
            {session?.sharing &&
            !isTerminal &&
            session?.last_location?.coordinates?.length === 2 ? (
              <LiveTrackingMap
                donorCoordinates={session.last_location.coordinates}
                hospitalCoordinates={session.hospital?.location?.coordinates}
                donorFirstName={session.donor?.firstName || 'Donor'}
                hospitalName={session.hospital?.name || request?.hospitalName}
                isStale={isStale}
                onRouteCalculated={setRouteMetrics}
              />
            ) : (
              <div className="card flex min-h-[240px] flex-col items-center justify-center p-6 text-center">
                <MapPin className="h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-bold text-[#14213D]">
                  {!session
                    ? 'Map will appear once a donor shares location'
                    : session.status === 'completed'
                      ? 'Donation completed — location data deleted'
                      : session.status === 'cancelled'
                        ? 'Session cancelled — no location stored'
                        : session.sharing
                          ? 'Waiting for first GPS fix from donor...'
                          : 'Donor accepted without live map sharing'}
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  {session && !session.sharing && !isTerminal
                    ? 'The donor chose not to share live GPS coordinates. You can still follow their progress on the live timeline.'
                    : 'Status updates appear automatically in real time.'}
                </p>
              </div>
            )}
          </div>

          {/* Right: Order-Style Vertical Timeline */}
          <div className="lg:col-span-5">
            <div className="card p-5 sm:p-6">
              <h3 className="mb-5 text-base font-bold text-[#14213D]">Live Trip Timeline</h3>
              <TrackingTimeline request={request} session={session} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
