import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, MapPin, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../hooks/useNotifications';
import { formatDateTime, getApiErrorMessage } from '../utils/formatters';
import { BloodGroupBadge } from './Badges';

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
  if (normalizedRole === 'donor') return '/notifications';
  if (normalizedRole === 'patient') return reqId ? `/track/${reqId}` : '/dashboard/patient/track';
  if (normalizedRole === 'hospital') return reqId ? `/track/${reqId}` : '/dashboard/hospital/requests';
  if (normalizedRole === 'admin') return '/dashboard/admin/requests';
  return '/notifications';
}

export function NotificationBell({ onViewAll }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    notifications,
    unreadCount,
    markRead,
    markAllRead,
    respondToNotification,
  } = useNotifications();
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleRespond = async (e, id, action) => {
    e.stopPropagation();
    setBusyId(id);
    setErrMsg('');
    try {
      await respondToNotification(id, action);
    } catch (err) {
      setErrMsg(getApiErrorMessage(err, 'Unable to send response.'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#14213D] transition hover:bg-slate-50"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D62828] px-1 text-[11px] font-bold text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h4 className="text-sm font-bold text-[#14213D]">Notifications</h4>
              <p className="text-xs text-slate-500">{unreadCount} unread</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D62828] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all as read
              </button>
            )}
          </div>

          {errMsg && (
            <div className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
              {errMsg}
            </div>
          )}

          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                No notifications yet.
              </p>
            ) : (
              notifications.slice(0, 8).map((n) => {
                const isUnread = !(n.isRead || n.is_read);
                const isNewRequest = n.type === 'NEW_REQUEST';
                const canAct = isNewRequest && n.action_status === 'pending';

                return (
                  <div
                    key={n._id}
                    onClick={() => {
                      if (isUnread) markRead(n._id);
                      if (!canAct) {
                        const target = getNotificationRoute(n, user?.role);
                        if (target) {
                          setOpen(false);
                          navigate(target);
                        }
                      }
                    }}
                    className={`cursor-pointer px-4 py-3 text-left transition hover:bg-slate-50 ${
                      isUnread ? 'bg-red-50/40' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {n.payload?.bloodGroup && (
                          <BloodGroupBadge group={n.payload.bloodGroup} />
                        )}
                        <p className="text-xs font-semibold text-[#14213D]">{n.title}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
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
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#D62828]" />
                        )}
                      </div>
                    </div>

                    {isNewRequest && n.payload ? (
                      <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                        <p className="font-medium text-[#14213D]">
                          {n.payload.hospital} · {n.payload.units} unit(s)
                        </p>
                        {n.payload.distance && (
                          <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            <MapPin className="h-3 w-3 text-[#D62828]" />
                            {n.payload.distance} away
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">{n.message}</p>
                    )}

                    <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>

                    {canAct && (
                      <div className="mt-2.5 flex gap-2">
                        <button
                          type="button"
                          disabled={busyId === n._id}
                          onClick={(e) => handleRespond(e, n._id, 'accept')}
                          className="btn-primary flex-1 py-1.5 px-2.5 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> I can donate
                        </button>
                        <button
                          type="button"
                          disabled={busyId === n._id}
                          onClick={(e) => handleRespond(e, n._id, 'decline')}
                          className="btn-outline flex-1 py-1.5 px-2.5 text-xs"
                        >
                          <X className="h-3.5 w-3.5" /> Not now
                        </button>
                      </div>
                    )}

                    {isNewRequest && n.action_status && n.action_status !== 'pending' && (
                      <span
                        className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          n.action_status === 'accepted'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {n.action_status}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/notifications');
              }}
              className="text-xs font-semibold text-[#D62828] hover:underline"
            >
              Open /notifications
            </button>
            {onViewAll && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onViewAll();
                }}
                className="text-xs font-semibold text-[#14213D] hover:text-[#D62828]"
              >
                Portal view
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
