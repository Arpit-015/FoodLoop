import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardList,
  Flag,
  Package,
  Search,
  ShieldAlert,
  Truck,
  Users,
  XCircle
} from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../constants/domain.js';
import DashboardLayout from '../../components/dashboard/DashboardLayout.jsx';
import AnalyticsChartsPanel from '../../components/dashboard/AnalyticsChartsPanel.jsx';
import NotificationsPanel from '../../components/dashboard/NotificationsPanel.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import ConfirmModal from '../../components/common/ConfirmModal.jsx';

export default function AdminDashboard() {
  const { user, unreadNotifications, setUnreadNotifications } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('analytics');
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [donations, setDonations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [reports, setReports] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userVerifyFilter, setUserVerifyFilter] = useState('');

  const [verifyModal, setVerifyModal] = useState(null);
  const [verifyNotes, setVerifyNotes] = useState('');
  const [reportModal, setReportModal] = useState(null);
  const [reportUpdate, setReportUpdate] = useState({
    status: 'resolved',
    adminNotes: '',
    actionTaken: '',
    unflagDonation: true
  });
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [
        statsRes,
        usersRes,
        donRes,
        reqRes,
        delRes,
        repRes,
        notifRes
      ] = await Promise.all([
        api.get('/analytics/overview'),
        api.get('/admin/users'),
        api.get('/admin/donations'),
        api.get('/admin/requests'),
        api.get('/admin/deliveries'),
        api.get('/admin/reports'),
        api.get('/notifications?limit=25')
      ]);

      setAnalytics(statsRes.data.analytics);
      setUsers(usersRes.data.users || []);
      setDonations(donRes.data.donations || []);
      setRequests(reqRes.data.requests || []);
      setDeliveries(delRes.data.deliveries || []);
      setReports(repRes.data.reports || []);
      setNotifications(notifRes.data.notifications || []);
      setUnreadNotifications(notifRes.data.unreadCount || 0);
    } catch (err) {
      toast.error(err.friendlyMessage || 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRealtime = useCallback(
    (eventName) => {
      if (['notification:new', 'donation:created', 'request:created'].includes(eventName)) {
        loadAll();
      }
    },
    [loadAll]
  );

  const handleVerifySubmit = async () => {
    if (!verifyModal) return;
    setSubmitting(true);
    try {
      await api.patch(`/admin/users/${verifyModal.user._id}/verify`, {
        verificationStatus: verifyModal.decision,
        verificationNotes: verifyNotes
      });
      toast.success(`User marked as ${verifyModal.decision}.`);
      setVerifyModal(null);
      setVerifyNotes('');
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Failed to update verification.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUserStatus = async (targetUser) => {
    try {
      await api.patch(`/admin/users/${targetUser._id}/status`, {
        isActive: !targetUser.isActive
      });
      toast.success(
        targetUser.isActive ? 'User suspended.' : 'User reactivated.'
      );
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not update user status.');
    }
  };

  const handleModerateDonation = async (donationId, action) => {
    try {
      await api.patch(`/admin/donations/${donationId}/moderate`, {
        action,
        note: `Moderated by admin (${action})`
      });
      toast.success(`Donation ${action} applied.`);
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Moderation action failed.');
    }
  };

  const handleResolveReport = async () => {
    if (!reportModal) return;
    setSubmitting(true);
    try {
      await api.patch(`/admin/reports/${reportModal._id}`, reportUpdate);
      toast.success('Report updated.');
      setReportModal(null);
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not update report.');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingVerifCount = users.filter(
    (u) => ['donor', 'ngo'].includes(u.role) && u.verificationStatus === 'pending'
  ).length;
  const openReportCount = reports.filter((r) =>
    ['open', 'under_review'].includes(r.status)
  ).length;

  const navItems = [
    { id: 'analytics', label: 'Platform Analytics', icon: BarChart3 },
    {
      id: 'users',
      label: 'Users & Verification',
      icon: Users,
      badge: pendingVerifCount
    },
    { id: 'donations', label: 'Donations Oversight', icon: Package },
    { id: 'operations', label: 'Requests & Deliveries', icon: ClipboardList },
    { id: 'reports', label: 'Safety Reports', icon: Flag, badge: openReportCount },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications
    }
  ];

  const summary = analytics?.summary || {};
  const filteredUsers = users.filter((u) => {
    if (userRoleFilter && u.role !== userRoleFilter) return false;
    if (userVerifyFilter && u.verificationStatus !== userVerifyFilter) return false;
    if (userSearch.trim()) {
      const q = userSearch.trim().toLowerCase();
      const org =
        u.donorProfile?.organizationName || u.ngoProfile?.organizationName || '';
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        org.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <DashboardLayout
      title="Administrator Governance Console"
      subtitle="Verify donors and NGOs, moderate listings, resolve safety reports, and track platform impact."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRealtimeEvent={handleRealtime}
    >
      {loading ? <LoadingSpinner label="Loading admin console..." /> : null}

      {!loading && activeTab === 'analytics' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Meals Redistributed</p>
              <p className="text-2xl font-extrabold text-forest-800 mt-1">
                {summary.estimatedMealsRedistributed ?? 0}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Successful Deliveries</p>
              <p className="text-2xl font-extrabold text-slate-950 mt-1">
                {summary.successfulDeliveries ?? 0}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-amber-200 shadow-card p-5">
              <p className="text-xs font-semibold text-amber-800">Pending Verifications</p>
              <p className="text-2xl font-extrabold text-amber-700 mt-1">
                {pendingVerifCount}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-rose-200 shadow-card p-5">
              <p className="text-xs font-semibold text-rose-800">Open Safety Reports</p>
              <p className="text-2xl font-extrabold text-rose-700 mt-1">
                {openReportCount}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-forest-50 border border-forest-100 rounded-2xl p-4">
              <p className="text-xs font-semibold text-forest-800">Verified Donors</p>
              <p className="text-xl font-extrabold text-forest-950 mt-0.5">
                {summary.activeDonors ?? 0}
              </p>
            </div>
            <div className="bg-forest-50 border border-forest-100 rounded-2xl p-4">
              <p className="text-xs font-semibold text-forest-800">Verified NGOs</p>
              <p className="text-xl font-extrabold text-forest-950 mt-0.5">
                {summary.verifiedNgos ?? 0}
              </p>
            </div>
            <div className="bg-forest-50 border border-forest-100 rounded-2xl p-4">
              <p className="text-xs font-semibold text-forest-800">Active Volunteers</p>
              <p className="text-xl font-extrabold text-forest-950 mt-0.5">
                {summary.activeVolunteers ?? 0}
              </p>
            </div>
          </div>

          <AnalyticsChartsPanel analytics={analytics} />
        </div>
      ) : null}

      {!loading && activeTab === 'users' ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-forest-100 p-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, or organization..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Roles</option>
              <option value="donor">Donor</option>
              <option value="ngo">NGO</option>
              <option value="volunteer">Volunteer</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={userVerifyFilter}
              onChange={(e) => setUserVerifyFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Verification States</option>
              <option value="pending">Pending</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredUsers.map((u) => {
              const orgName =
                u.donorProfile?.organizationName || u.ngoProfile?.organizationName;
              const regDoc =
                u.donorProfile?.fssaiOrLicenseNumber ||
                u.ngoProfile?.registrationNumber;

              return (
                <div
                  key={u._id}
                  className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {u.role}
                      </span>
                      <StatusBadge status={u.verificationStatus} />
                      {!u.isActive ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                          Suspended
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {orgName ? `${orgName} (${u.name})` : u.name}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {u.email} · {u.phone} · {u.address?.city || 'India'}
                      {regDoc ? ` · Reg/ID: ${regDoc}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {['donor', 'ngo'].includes(u.role) &&
                    u.verificationStatus !== 'verified' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setVerifyModal({ user: u, decision: 'verified' })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verify
                      </button>
                    ) : null}

                    {['donor', 'ngo'].includes(u.role) &&
                    u.verificationStatus === 'pending' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setVerifyModal({ user: u, decision: 'rejected' })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    ) : null}

                    {u._id !== user._id ? (
                      <button
                        type="button"
                        onClick={() => handleToggleUserStatus(u)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                          u.isActive
                            ? 'border-slate-300 text-slate-700 hover:bg-slate-50'
                            : 'border-forest-300 bg-forest-50 text-forest-900 hover:bg-forest-100'
                        }`}
                      >
                        {u.isActive ? 'Suspend' : 'Reactivate'}
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {!loading && activeTab === 'donations' ? (
        <div className="space-y-3">
          {donations.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No food donations listed yet"
              description="Active, reserved, expired, and delivered surplus listings will appear here for moderation."
            />
          ) : (
            donations.map((d) => (
            <div
              key={d._id}
              className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={d.status} />
                  {d.isFlagged ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Flagged
                    </span>
                  ) : null}
                </div>
                <Link
                  to={`/donations/${d._id}`}
                  className="text-base font-bold text-slate-900 hover:text-forest-800 block"
                >
                  {d.foodName}
                </Link>
                <p className="text-xs text-slate-600">
                  Donor: {d.donor?.donorProfile?.organizationName || d.donor?.name} ·{' '}
                  {d.remainingQuantity}/{d.quantity} {d.unit} · Expires{' '}
                  {formatDateTime(d.consumeBefore)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {d.isFlagged ? (
                  <button
                    type="button"
                    onClick={() => handleModerateDonation(d._id, 'unflag')}
                    className="px-3 py-1.5 rounded-xl bg-forest-50 border border-forest-200 text-forest-800 text-xs font-semibold"
                  >
                    Unflag
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleModerateDonation(d._id, 'flag')}
                    className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"
                  >
                    Flag Safety
                  </button>
                )}

                {!['delivered', 'cancelled', 'expired'].includes(d.status) ? (
                  <button
                    type="button"
                    onClick={() => handleModerateDonation(d._id, 'cancel')}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
                  >
                    Cancel Listing
                  </button>
                ) : null}
              </div>
            </div>
          ))
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'operations' ? (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-forest-700" />
              Platform Requests ({requests.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {requests.map((r) => (
                <div
                  key={r._id}
                  className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {r.donation?.foodName || 'Donation'} — {r.requestedQuantity}{' '}
                      {r.donation?.unit}
                    </p>
                    <p className="text-slate-600">
                      NGO: {r.ngo?.ngoProfile?.organizationName || r.ngo?.name} · Donor:{' '}
                      {r.donor?.donorProfile?.organizationName || r.donor?.name}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Truck className="w-5 h-5 text-forest-700" />
              Platform Deliveries ({deliveries.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {deliveries.map((del) => (
                <div
                  key={del._id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {del.donation?.foodName} ({del.estimatedDistanceKm} km)
                    </p>
                    <p className="text-slate-600">
                      Volunteer: {del.volunteer?.name || 'Unassigned'} · NGO:{' '}
                      {del.ngo?.ngoProfile?.organizationName || del.ngo?.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {del.proofOfDelivery?.url ? (
                      <img
                        src={resolveMediaUrl(del.proofOfDelivery.url)}
                        alt="Proof"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                      />
                    ) : null}
                    <StatusBadge status={del.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {!loading && activeTab === 'reports' ? (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-500">
              No safety or moderation reports filed.
            </div>
          ) : (
            reports.map((rep) => (
              <div
                key={rep._id}
                className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={rep.status} />
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[11px] font-bold uppercase text-rose-800">
                      {rep.severity}
                    </span>
                    <span className="text-xs font-semibold text-slate-700 capitalize">
                      {rep.reason.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReportModal(rep);
                      setReportUpdate({
                        status: rep.status === 'open' ? 'resolved' : rep.status,
                        adminNotes: rep.adminNotes || '',
                        actionTaken: rep.actionTaken || '',
                        unflagDonation: false
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900"
                  >
                    Review &amp; Resolve
                  </button>
                </div>

                <p className="text-sm text-slate-800">{rep.description}</p>
                <p className="text-xs text-slate-500">
                  Reported by: {rep.reporter?.name} ({rep.reporter?.role}) ·{' '}
                  {formatDateTime(rep.createdAt)}
                  {rep.targetDonation
                    ? ` · Target: ${rep.targetDonation.foodName}`
                    : ''}
                </p>
              </div>
            ))
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'notifications' ? (
        <NotificationsPanel notifications={notifications} onRefresh={loadAll} />
      ) : null}

      <ConfirmModal
        open={Boolean(verifyModal)}
        title={
          verifyModal?.decision === 'verified'
            ? 'Verify Organization Account'
            : 'Reject Verification'
        }
        description={`${
          verifyModal?.decision === 'verified' ? 'Approve' : 'Reject'
        } ${verifyModal?.user?.name} (${verifyModal?.user?.role})?`}
        confirmLabel={
          verifyModal?.decision === 'verified' ? 'Confirm Verification' : 'Reject'
        }
        confirmVariant={verifyModal?.decision === 'verified' ? 'primary' : 'danger'}
        loading={submitting}
        onConfirm={handleVerifySubmit}
        onClose={() => {
          setVerifyModal(null);
          setVerifyNotes('');
        }}
      >
        <input
          type="text"
          value={verifyNotes}
          onChange={(e) => setVerifyNotes(e.target.value)}
          placeholder="Verification notes (optional)..."
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </ConfirmModal>

      <ConfirmModal
        open={Boolean(reportModal)}
        title="Resolve Safety / Moderation Report"
        description={`Update status for report regarding "${
          reportModal?.targetDonation?.foodName || reportModal?.targetType
        }".`}
        confirmLabel="Save Resolution"
        loading={submitting}
        onConfirm={handleResolveReport}
        onClose={() => setReportModal(null)}
      >
        <div className="space-y-3">
          <select
            value={reportUpdate.status}
            onChange={(e) =>
              setReportUpdate((p) => ({ ...p, status: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="under_review">Under Review</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </select>
          <input
            type="text"
            value={reportUpdate.actionTaken}
            onChange={(e) =>
              setReportUpdate((p) => ({ ...p, actionTaken: e.target.value }))
            }
            placeholder="Action taken..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            value={reportUpdate.adminNotes}
            onChange={(e) =>
              setReportUpdate((p) => ({ ...p, adminNotes: e.target.value }))
            }
            placeholder="Admin review notes..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          {reportModal?.targetDonation?.isFlagged ? (
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={reportUpdate.unflagDonation}
                onChange={(e) =>
                  setReportUpdate((p) => ({ ...p, unflagDonation: e.target.checked }))
                }
              />
              Unflag target donation listing
            </label>
          ) : null}
        </div>
      </ConfirmModal>
    </DashboardLayout>
  );
}
