import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { AlertTriangle, Bell, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { notificationService } from '../services';
import { api, getStoredToken } from '../services/api';

export const NotificationContext = createContext(null);

const POLL_FALLBACK_MS = 10000;

function isUrgentNotification(n) {
  const urgency = String(n?.urgency || n?.priority || '').toLowerCase();
  return urgency === 'urgent' || urgency === 'critical';
}

function shouldShowToast(n) {
  if (!n) return false;
  if (isUrgentNotification(n)) return true;
  return ['NEW_REQUEST', 'matching_request'].includes(n.type);
}

export function NotificationProvider({ children }) {
  const navigate = useNavigate();
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const socketConnectedRef = useRef(false);
  const toastTimerRef = useRef(null);

  const token = getStoredToken();
  const canSyncNotifications =
    !authLoading && isAuthenticated && Boolean(user) && Boolean(token);

  const showUrgentToast = useCallback((incoming) => {
    if (!shouldShowToast(incoming)) return;
    setToast(incoming);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 8000);
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!canSyncNotifications || !getStoredToken()) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const [listData, countData] = await Promise.all([
        notificationService.list({ limit: 30 }),
        notificationService.getUnreadCount().catch(() => null),
      ]);
      setNotifications(listData.notifications || []);
      setUnreadCount(
        countData?.unreadCount ?? listData.unreadCount ?? 0
      );
    } catch {
      // 401 is handled globally by api interceptor which clears token & redirects
    } finally {
      setLoading(false);
    }
  }, [canSyncNotifications]);

  useEffect(() => {
    if (!canSyncNotifications) {
      socketConnectedRef.current = false;
      setNotifications([]);
      setUnreadCount(0);
      setToast(null);
      return undefined;
    }

    const activeToken = getStoredToken();
    if (!activeToken) return undefined;

    fetchNotifications();

    const handleIncoming = (incoming) => {
      if (!incoming?._id) return;
      setNotifications((prev) => {
        if (prev.some((n) => n._id === incoming._id)) return prev;
        return [incoming, ...prev].slice(0, 50);
      });
      setUnreadCount((prev) => prev + (incoming.isRead || incoming.is_read ? 0 : 1));
      showUrgentToast(incoming);
    };

    // 1. Socket.IO user room real-time connection
    const socket = io('/', {
      auth: { token: activeToken },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      socketConnectedRef.current = true;
    });

    socket.on('disconnect', () => {
      socketConnectedRef.current = false;
    });

    socket.on('notification:new', handleIncoming);
    socket.on('notification:updated', (updated) => {
      if (!updated?._id) return;
      setNotifications((prev) =>
        prev.map((n) => (n._id === updated._id ? { ...n, ...updated } : n))
      );
    });

    // 2. Keep SSE stream as secondary real-time channel if available
    let eventSource;
    if (typeof EventSource !== 'undefined') {
      const baseUrl = (api.defaults.baseURL || '/api').replace(/\/$/, '');
      eventSource = new EventSource(
        `${baseUrl}/notifications/stream?token=${encodeURIComponent(activeToken)}`
      );
      eventSource.addEventListener('notification', (event) => {
        try {
          handleIncoming(JSON.parse(event.data));
        } catch {
          // ignore malformed SSE payload
        }
      });
    }

    // 3. 10-second polling fallback when socket is disconnected and refresh on window focus
    const pollInterval = setInterval(() => {
      if (!getStoredToken()) {
        clearInterval(pollInterval);
        return;
      }
      if (!socketConnectedRef.current) {
        fetchNotifications();
      }
    }, POLL_FALLBACK_MS);

    const handleFocus = () => {
      if (getStoredToken()) {
        fetchNotifications();
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      socketConnectedRef.current = false;
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
      socket.disconnect();
      if (eventSource) eventSource.close();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [canSyncNotifications, fetchNotifications, showUrgentToast]);

  const markRead = async (id) => {
    try {
      const target = notifications.find((n) => n._id === id);
      const wasUnread = target && !(target.isRead || target.is_read);
      await notificationService.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true, is_read: true } : n))
      );
      if (wasUnread) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // Ignore transient mark-read errors
    }
  };

  const markAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, is_read: true }))
      );
      setUnreadCount(0);
    } catch {
      // Ignore transient mark-all-read errors
    }
  };

  const respondToNotification = async (id, action) => {
    const res = await notificationService.respond(id, action);
    const updatedNotif = res?.notification;
    const wasUnread = notifications.some(
      (n) => n._id === id && !(n.isRead || n.is_read)
    );
    setNotifications((prev) =>
      prev.map((n) =>
        n._id === id
          ? {
              ...n,
              ...(updatedNotif || {}),
              isRead: true,
              is_read: true,
              action_status: action === 'accept' ? 'accepted' : 'declined',
            }
          : n
      )
    );
    if (wasUnread) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    return res;
  };

  const handleToastClick = () => {
    if (!toast) return;
    const current = toast;
    setToast(null);
    if (!(current.isRead || current.is_read)) markRead(current._id);
    if (
      ['TRACKING_STARTED', 'DONOR_NEARBY', 'DONOR_ARRIVED', 'DONOR_OFFER', 'donor_response'].includes(
        current.type
      ) &&
      (current.request_id || current.relatedId)
    ) {
      navigate(`/track/${current.request_id || current.relatedId}`);
    } else if (
      ['NEW_REQUEST', 'matching_request'].includes(current.type) &&
      String(user?.role || '').toLowerCase() === 'donor'
    ) {
      navigate('/dashboard/donor/requests');
    } else {
      navigate('/notifications');
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        fetchNotifications,
        markRead,
        markAllRead,
        respondToNotification,
      }}
    >
      {children}

      {toast && (
        <div
          role="status"
          aria-live="assertive"
          className={`fixed bottom-4 right-4 z-[60] w-[calc(100vw-2rem)] max-w-sm rounded-xl border bg-white p-4 shadow-xl ${
            isUrgentNotification(toast) ? 'border-red-200' : 'border-slate-200'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${
                isUrgentNotification(toast) ? 'bg-[#D62828]' : 'bg-[#14213D]'
              }`}
            >
              {String(toast.urgency || toast.priority).toLowerCase() === 'critical' ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <Bell className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    isUrgentNotification(toast)
                      ? 'bg-red-100 text-[#D62828]'
                      : 'bg-slate-100 text-[#14213D]'
                  }`}
                >
                  {toast.urgency || toast.priority || 'Request'}
                </span>
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  className="text-slate-400 hover:text-slate-600"
                  aria-label="Dismiss notification"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleToastClick}
                className="mt-1 block text-left"
              >
                <p className="text-xs font-bold text-[#14213D] hover:underline">{toast.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{toast.message}</p>
              </button>
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}
