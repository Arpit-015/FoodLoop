import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Compass, ShieldAlert, UserCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getSocket } from '../../services/socket.js';
import StatusBadge from '../common/StatusBadge.jsx';

export default function DashboardLayout({
  title,
  subtitle,
  navItems = [],
  activeTab,
  onTabChange,
  headerActions = null,
  onRealtimeEvent = null,
  children
}) {
  const { user, unreadNotifications } = useAuth();

  useEffect(() => {
    const sock = getSocket();
    if (!sock || !onRealtimeEvent) return undefined;

    const events = [
      'notification:new',
      'donation:created',
      'request:created',
      'request:updated',
      'delivery:available',
      'delivery:updated',
      'account:verification'
    ];

    const handler = (eventName) => (payload) => {
      onRealtimeEvent(eventName, payload);
    };

    const listeners = events.map((ev) => {
      const fn = handler(ev);
      sock.on(ev, fn);
      return [ev, fn];
    });

    return () => {
      listeners.forEach(([ev, fn]) => sock.off(ev, fn));
    };
  }, [onRealtimeEvent]);

  return (
    <div className="bg-forest-50/40 min-h-[85vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar */}
          <aside className="lg:col-span-3 bg-white rounded-3xl border border-forest-100 shadow-card p-5 lg:sticky lg:top-20 space-y-5">
            <div className="pb-4 border-b border-forest-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-forest-100 text-forest-900">
                  {user?.role} portal
                </span>
                <StatusBadge status={user?.verificationStatus} />
              </div>
              <h2 className="text-lg font-extrabold text-slate-950 truncate">
                {user?.donorProfile?.organizationName ||
                  user?.ngoProfile?.organizationName ||
                  user?.name}
              </h2>
              <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            </div>

            <nav className="space-y-1" aria-label="Dashboard sections">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-forest-800 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-forest-50 hover:text-forest-900'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge > 0 ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          active
                            ? 'bg-white text-forest-900'
                            : 'bg-forest-100 text-forest-800'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-forest-100 space-y-1.5">
              <Link
                to="/discover"
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-forest-50 hover:text-forest-900"
              >
                <Compass className="w-4 h-4 text-forest-700" />
                Live Food Map
              </Link>
              <Link
                to="/profile"
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-forest-50 hover:text-forest-900"
              >
                <UserCircle className="w-4 h-4 text-forest-700" />
                Profile &amp; Coordinates
              </Link>
              <div className="flex items-center justify-between px-3.5 py-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-forest-700" />
                  Unread Alerts
                </span>
                <span className="font-bold text-forest-900">{unreadNotifications}</span>
              </div>
            </div>
          </aside>

          {/* Main Panel */}
          <div className="lg:col-span-9 space-y-6">
            <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-950">{title}</h1>
                {subtitle ? (
                  <p className="text-sm text-slate-600 mt-0.5">{subtitle}</p>
                ) : null}
              </div>
              {headerActions ? <div className="flex flex-wrap gap-2">{headerActions}</div> : null}
            </div>

            {user?.verificationStatus === 'pending' ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-950">
                <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Account Verification Pending</p>
                  <p className="text-xs text-amber-900 mt-0.5">
                    An administrator must verify your organization before publishing or
                    claiming donations. Complete your details in{' '}
                    <Link to="/profile" className="underline font-bold">
                      Profile &amp; Coordinates
                    </Link>
                    .
                  </p>
                </div>
              </div>
            ) : null}

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
