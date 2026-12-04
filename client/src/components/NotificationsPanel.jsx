import { Bell, Check, CheckCheck } from 'lucide-react';
import { useNotifications } from '../hooks/useNotifications';
import { formatDateTime } from '../utils/formatters';
import { EmptyState } from './EmptyState';

export function NotificationsPanel() {
  const { notifications, unreadCount, markRead, markAllRead, fetchNotifications } =
    useNotifications();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Notifications</h2>
          <p className="text-sm text-slate-500">
            Stay updated on matching blood requests, approvals, and inventory alerts ({unreadCount} unread).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchNotifications} className="btn-outline py-2 text-xs">
            Refresh
          </button>
          {unreadCount > 0 && (
            <button type="button" onClick={markAllRead} className="btn-primary py-2 text-xs">
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </button>
          )}
        </div>
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="You are all caught up. Important updates will appear here."
        />
      ) : (
        <div className="card divide-y divide-slate-100">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                !n.isRead ? 'bg-red-50/40' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 rounded-lg p-2 ${
                    !n.isRead
                      ? 'bg-[#D62828]/10 text-[#D62828]'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-[#14213D]">{n.title}</h4>
                    {!n.isRead && (
                      <span className="rounded-full bg-[#D62828] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        New
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
              </div>

              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n._id)}
                  className="btn-outline shrink-0 py-1.5 px-3 text-xs"
                >
                  <Check className="h-3.5 w-3.5" /> Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
