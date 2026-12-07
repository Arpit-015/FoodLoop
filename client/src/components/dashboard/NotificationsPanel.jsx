import { Bell, Check, CheckCheck } from 'lucide-react';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../constants/domain.js';
import EmptyState from '../common/EmptyState.jsx';

export default function NotificationsPanel({ notifications = [], onRefresh }) {
  const { setUnreadNotifications } = useAuth();
  const toast = useToast();

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setUnreadNotifications((prev) => Math.max(0, prev - 1));
      onRefresh?.();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not mark notification read.');
    }
  };

  const handleMarkAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      setUnreadNotifications(0);
      toast.success('All notifications marked as read.');
      onRefresh?.();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not clear unread notifications.');
    }
  };

  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Bell className="w-5 h-5 text-forest-700" />
          Notification Center
        </h3>
        {hasUnread ? (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-50 text-forest-800 text-xs font-bold hover:bg-forest-100"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        ) : null}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="Real-time updates for claims, approvals, pickups, and verifications appear here."
        />
      ) : (
        <div className="divide-y divide-slate-100">
          {notifications.map((item) => (
            <div
              key={item._id}
              className={`py-3.5 px-3.5 rounded-xl flex items-start justify-between gap-4 ${
                item.isRead ? 'bg-white' : 'bg-forest-50/70'
              }`}
            >
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{item.message}</p>
                <p className="text-[11px] text-slate-400">{formatDateTime(item.createdAt)}</p>
              </div>
              {!item.isRead ? (
                <button
                  type="button"
                  onClick={() => handleMarkRead(item._id)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-forest-200 text-xs font-semibold text-forest-800 hover:bg-forest-100"
                >
                  <Check className="w-3.5 h-3.5" />
                  Read
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
