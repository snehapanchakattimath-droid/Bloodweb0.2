import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, MapPin, Navigation, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../hooks/useNotifications';
import { formatDateTime, getApiErrorMessage } from '../utils/formatters';
import { BloodGroupBadge } from './Badges';
import { EmptyState } from './EmptyState';
import { LoadingSpinner } from './LoadingSpinner';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'needs_action', label: 'Needs action' },
  { key: 'unread', label: 'Unread' },
];

function getUrgencyBadgeClass(urgency) {
  const u = String(urgency || '').toLowerCase();
  if (u === 'critical') return 'bg-[#D62828] text-white';
  if (u === 'urgent') return 'bg-amber-100 text-amber-800';
  return 'bg-slate-100 text-slate-700';
}

function getNotificationRoute(notification, role) {
  const reqId = notification.request_id || notification.relatedId;
  if (!reqId && notification.relatedModel !== 'BloodRequest') return null;
  const normalizedRole = String(role || '').trim().toLowerCase();
  if (
    ['TRACKING_STARTED', 'DONOR_NEARBY', 'DONOR_ARRIVED', 'DONOR_OFFER', 'REQUEST_FULFILLED', 'donor_response'].includes(
      notification.type
    ) &&
    reqId &&
    ['patient', 'hospital', 'donor'].includes(normalizedRole)
  ) {
    return `/track/${reqId}`;
  }
  if (normalizedRole === 'donor') return '/dashboard/donor/requests';
  if (normalizedRole === 'patient') return reqId ? `/track/${reqId}` : '/dashboard/patient/track';
  if (normalizedRole === 'hospital') return reqId ? `/track/${reqId}` : '/dashboard/hospital/requests';
  if (normalizedRole === 'admin') return '/dashboard/admin/requests';
  return null;
}

export function NotificationsPanel() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    notifications,
    unreadCount,
    loading,
    markRead,
    markAllRead,
    fetchNotifications,
    respondToNotification,
  } = useNotifications();

  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const filtered = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((n) => !(n.isRead || n.is_read));
    }
    if (filter === 'needs_action') {
      return notifications.filter(
        (n) =>
          ['NEW_REQUEST', 'matching_request'].includes(n.type) &&
          n.action_status === 'pending'
      );
    }
    return notifications;
  }, [filter, notifications]);

  const handleRespond = async (id, action) => {
    setBusyId(id);
    setError('');
    setFeedback('');
    try {
      const res = await respondToNotification(id, action);
      setFeedback(
        action === 'accept'
          ? res?.alreadyResponded
            ? 'Offer already recorded.'
            : 'Thank you! Donation offer sent to the patient.'
          : 'Request declined.'
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to respond to notification.'));
    } finally {
      setBusyId('');
    }
  };

  const handleOpenNotification = (n) => {
    if (!(n.isRead || n.is_read)) {
      markRead(n._id);
    }
    const route = getNotificationRoute(n, user?.role);
    if (route) {
      navigate(route);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Notifications</h2>
          <p className="text-sm text-slate-500">
            Live blood requests, donor offers, and tracking alerts ({unreadCount} unread).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchNotifications}
            className="btn-outline py-2 px-3 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="btn-primary py-2 px-3.5 text-xs"
            >
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-[#14213D] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}

      {loading && notifications.length === 0 ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={
            filter === 'needs_action'
              ? 'No pending requests need action'
              : filter === 'unread'
                ? 'No unread notifications'
                : 'No notifications'
          }
          description="You are all caught up. Matching blood requests and offers appear here in real time."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const isUnread = !(n.isRead || n.is_read);
            const isNewRequest = n.type === 'NEW_REQUEST';
            const canAct = isNewRequest && n.action_status === 'pending';
            const route = getNotificationRoute(n, user?.role);
            const reqId = n.request_id || n.relatedId;

            return (
              <div
                key={n._id}
                onClick={() => {
                  if (isUnread) markRead(n._id);
                }}
                className={`card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center ${
                  isUnread ? 'border-red-200 bg-red-50/40' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  {isNewRequest && n.payload?.bloodGroup ? (
                    <BloodGroupBadge group={n.payload.bloodGroup} size="lg" />
                  ) : (
                    <div
                      className={`mt-0.5 rounded-lg p-2.5 ${
                        isUnread
                          ? 'bg-[#D62828]/10 text-[#D62828]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Bell className="h-4 w-4" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-[#14213D]">{n.title}</h4>
                      {n.urgency && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${getUrgencyBadgeClass(
                            n.urgency
                          )}`}
                        >
                          {n.urgency}
                        </span>
                      )}
                      {isUnread && (
                        <span className="rounded-full bg-[#D62828] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                          New
                        </span>
                      )}
                      {isNewRequest && n.action_status && n.action_status !== 'pending' && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            n.action_status === 'accepted'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {n.action_status}
                        </span>
                      )}
                    </div>

                    {isNewRequest && n.payload ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                        <span>
                          <strong>Hospital:</strong> {n.payload.hospital}
                        </span>
                        <span>
                          <strong>Units:</strong> {n.payload.units}
                        </span>
                        {n.payload.distance && (
                          <span className="inline-flex items-center gap-1 font-medium text-[#14213D]">
                            <MapPin className="h-3.5 w-3.5 text-[#D62828]" />
                            {n.payload.distance}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                    )}

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span>{formatDateTime(n.createdAt)}</span>
                      {route && !canAct && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenNotification(n);
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-[#D62828] hover:underline"
                        >
                          <Navigation className="h-3 w-3" />
                          {n.type === 'DONOR_OFFER' || n.type === 'TRACKING_STARTED'
                            ? 'Track Live →'
                            : 'Open Request →'}
                        </button>
                      )}
                      {isNewRequest && n.action_status === 'accepted' && reqId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/track/${reqId}`);
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                        >
                          <Navigation className="h-3 w-3" /> Share Live Location →
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  {canAct && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === n._id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRespond(n._id, 'accept');
                        }}
                        className="btn-primary py-2 px-3.5 text-xs"
                      >
                        <Check className="h-3.5 w-3.5" /> I can donate
                      </button>
                      <button
                        type="button"
                        disabled={busyId === n._id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRespond(n._id, 'decline');
                        }}
                        className="btn-outline py-2 px-3.5 text-xs"
                      >
                        <X className="h-3.5 w-3.5" /> Not now
                      </button>
                    </>
                  )}
                  {isUnread && !canAct && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        markRead(n._id);
                      }}
                      className="btn-outline py-1.5 px-3 text-xs"
                    >
                      <Check className="h-3.5 w-3.5" /> Mark read
                    </button>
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
