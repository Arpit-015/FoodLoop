import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  Edit3,
  Inbox,
  Package,
  Plus,
  Star,
  Trash2,
  Truck,
  XCircle
} from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  CATEGORY_LABELS,
  formatDateTime,
  formatDeadlineCountdown
} from '../../constants/domain.js';
import DashboardLayout from '../../components/dashboard/DashboardLayout.jsx';
import AnalyticsChartsPanel from '../../components/dashboard/AnalyticsChartsPanel.jsx';
import NotificationsPanel from '../../components/dashboard/NotificationsPanel.jsx';
import DonationFormModal from '../../components/dashboard/DonationFormModal.jsx';
import ReviewModal from '../../components/dashboard/ReviewModal.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import ConfirmModal from '../../components/common/ConfirmModal.jsx';

export default function DonorDashboard() {
  const { user, unreadNotifications, setUnreadNotifications } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [donations, setDonations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [statusFilter, setStatusFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingDonation, setEditingDonation] = useState(null);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [approvalQtyMap, setApprovalQtyMap] = useState({});
  const [responseNoteMap, setResponseNoteMap] = useState({});
  const [reviewConfig, setReviewConfig] = useState({ open: false });

  const loadAll = useCallback(async () => {
    try {
      const [statsRes, donRes, reqRes, delRes, notifRes] = await Promise.all([
        api.get('/analytics/overview'),
        api.get('/donations/my'),
        api.get('/requests/incoming'),
        api.get('/deliveries/my'),
        api.get('/notifications?limit=25')
      ]);

      setAnalytics(statsRes.data.analytics);
      setDonations(donRes.data.donations || []);
      const reqList = reqRes.data.requests || [];
      setRequests(reqList);
      setDeliveries(delRes.data.deliveries || []);
      setNotifications(notifRes.data.notifications || []);
      setUnreadNotifications(notifRes.data.unreadCount || 0);

      setApprovalQtyMap((prev) => {
        const next = { ...prev };
        reqList.forEach((r) => {
          if (next[r._id] === undefined) {
            next[r._id] = r.requestedQuantity;
          }
        });
        return next;
      });
    } catch (err) {
      toast.error(err.friendlyMessage || 'Failed to load donor dashboard.');
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRealtime = useCallback(
    (eventName) => {
      if (
        ['notification:new', 'request:created', 'delivery:updated', 'account:verification'].includes(
          eventName
        )
      ) {
        loadAll();
      }
    },
    [loadAll]
  );

  const handleRespondRequest = async (reqId, action) => {
    setActionLoading(true);
    try {
      const payload = {
        action,
        donorResponseNote: responseNoteMap[reqId] || ''
      };
      if (action === 'approve') {
        payload.approvedQuantity = Number(approvalQtyMap[reqId]);
      }
      await api.patch(`/requests/${reqId}/respond`, payload);
      toast.success(
        action === 'approve'
          ? 'Request approved and quantity reserved!'
          : 'Request declined.'
      );
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not respond to request.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setActionLoading(true);
    try {
      await api.patch(`/donations/${cancelTarget._id}/cancel`, {
        reason: cancelReason || 'Cancelled by donor'
      });
      toast.success('Donation cancelled.');
      setCancelTarget(null);
      setCancelReason('');
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not cancel donation.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      await api.delete(`/donations/${deleteTarget._id}`);
      toast.success('Donation deleted.');
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not delete donation.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmPickup = async (deliveryId) => {
    try {
      await api.patch(`/deliveries/${deliveryId}/donor-pickup-confirm`);
      toast.success('Pickup handoff confirmed!');
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Failed to confirm pickup.');
    }
  };

  const pendingReqCount = requests.filter((r) => r.status === 'pending').length;
  const activeDeliveriesCount = deliveries.filter(
    (d) => !['delivered', 'cancelled'].includes(d.status)
  ).length;

  const navItems = [
    { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
    { id: 'donations', label: 'My Listings', icon: Package, badge: donations.length },
    {
      id: 'requests',
      label: 'Incoming Requests',
      icon: Inbox,
      badge: pendingReqCount
    },
    {
      id: 'deliveries',
      label: 'Deliveries & Handoffs',
      icon: Truck,
      badge: activeDeliveriesCount
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications
    }
  ];

  const isVerified = user?.verificationStatus === 'verified';
  const summary = analytics?.summary || {};
  const filteredDonations = statusFilter
    ? donations.filter((d) => d.status === statusFilter)
    : donations;

  return (
    <DashboardLayout
      title="Donor Redistribution Workspace"
      subtitle="Manage surplus food batches, respond to NGO claims, and confirm volunteer pickups."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRealtimeEvent={handleRealtime}
      headerActions={
        <button
          type="button"
          disabled={!isVerified}
          onClick={() => {
            setEditingDonation(null);
            setFormOpen(true);
          }}
          title={
            isVerified
              ? 'Publish new surplus food'
              : 'Admin verification required before publishing'
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-forest-800 text-white text-sm font-bold hover:bg-forest-900 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" />
          New Food Donation
        </button>
      }
    >
      {loading ? (
        <LoadingSpinner label="Loading donor workspace..." />
      ) : null}

      {!loading && activeTab === 'overview' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Total Listings</p>
              <p className="text-2xl font-extrabold text-slate-950 mt-1">
                {summary.totalDonations ?? 0}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Meals Redistributed</p>
              <p className="text-2xl font-extrabold text-forest-800 mt-1">
                {summary.estimatedMealsRedistributed ?? 0}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Pending Requests</p>
              <p className="text-2xl font-extrabold text-amber-700 mt-1">
                {pendingReqCount}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Completed Deliveries</p>
              <p className="text-2xl font-extrabold text-slate-950 mt-1">
                {summary.successfulDeliveries ?? 0}
              </p>
            </div>
          </div>

          <AnalyticsChartsPanel analytics={analytics} />
        </div>
      ) : null}

      {!loading && activeTab === 'donations' ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-forest-100 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {['', 'available', 'requested', 'reserved', 'accepted', 'delivered', 'expired', 'cancelled'].map(
                (st) => (
                  <button
                    key={st || 'all'}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize border ${
                      statusFilter === st
                        ? 'bg-forest-800 text-white border-forest-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-forest-50'
                    }`}
                  >
                    {st ? st.replace('_', ' ') : 'All'}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredDonations.length === 0 ? (
            <EmptyState
              title="No donations in this filter"
              description="Publish a surplus food listing to connect with verified local NGOs."
            />
          ) : (
            <div className="space-y-4">
              {filteredDonations.map((d) => {
                const img = d.images?.[0]?.url
                  ? resolveMediaUrl(d.images[0].url)
                  : resolveMediaUrl('/assets/demo/cooked-meals.svg');
                const canEdit =
                  ['available', 'requested'].includes(d.status) &&
                  d.remainingQuantity === d.quantity;
                const canCancel = !['delivered', 'cancelled', 'expired'].includes(d.status);

                return (
                  <div
                    key={d._id}
                    className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 flex flex-col sm:flex-row gap-4 items-start"
                  >
                    <img
                      src={img}
                      alt={d.foodName}
                      className="w-full sm:w-28 h-24 rounded-xl object-cover bg-forest-50 shrink-0"
                    />
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={d.status} />
                        <span className="text-xs font-semibold text-forest-700">
                          {CATEGORY_LABELS[d.category]}
                        </span>
                        <span className="text-xs text-slate-500">
                          · {formatDeadlineCountdown(d.consumeBefore)}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{d.foodName}</h3>
                      <p className="text-xs text-slate-600">
                        Remaining: <strong>{d.remainingQuantity}</strong> / {d.quantity}{' '}
                        {d.unit} · Est. {d.estimatedMeals} meals · {d.pickupAddress?.city}
                      </p>
                      {d.requestSummary?.pending ? (
                        <p className="text-xs font-semibold text-amber-700">
                          {d.requestSummary.pending} pending NGO request(s) awaiting response
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap sm:flex-col gap-2 shrink-0 w-full sm:w-auto">
                      <Link
                        to={`/donations/${d._id}`}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 text-center"
                      >
                        View
                      </Link>
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDonation(d);
                            setFormOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-forest-50 text-forest-800 border border-forest-200 text-xs font-semibold hover:bg-forest-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      ) : null}
                      {canCancel ? (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(d)}
                          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold hover:bg-amber-100"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      ) : null}
                      {!d.requestSummary?.approved && !d.requestSummary?.fulfilled ? (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(d)}
                          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'requests' ? (
        <div className="space-y-4">
          {requests.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No NGO requests yet"
              description="Requests from verified NGOs for your surplus listings will appear here."
            />
          ) : (
            requests.map((r) => (
              <div
                key={r._id}
                className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={r.status} />
                      {r.matchScoreSnapshot?.totalScore ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-forest-50 border border-forest-200 text-xs font-bold text-forest-800">
                          Match: {r.matchScoreSnapshot.totalScore}/100
                        </span>
                      ) : null}
                      <span className="text-xs text-slate-500">
                        {formatDateTime(r.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {r.ngo?.ngoProfile?.organizationName || r.ngo?.name}
                    </h3>
                    <p className="text-xs text-slate-600">
                      For: <strong>{r.donation?.foodName}</strong> · Requested:{' '}
                      <strong>
                        {r.requestedQuantity} {r.donation?.unit}
                      </strong>{' '}
                      (Remaining: {r.donation?.remainingQuantity}) · Beneficiaries:{' '}
                      {r.beneficiaryCount} ·{' '}
                      {r.needsVolunteerDelivery ? 'Needs Volunteer Delivery' : 'NGO Self-Pickup'}
                    </p>
                    {r.purposeNote ? (
                      <p className="text-xs text-slate-600 mt-1 bg-slate-50 rounded-lg px-3 py-1.5">
                        Note: {r.purposeNote}
                      </p>
                    ) : null}
                  </div>

                  <div className="text-xs text-right text-slate-500">
                    <p>{r.ngo?.phone}</p>
                    <p>{r.ngo?.email}</p>
                  </div>
                </div>

                {r.status === 'pending' ? (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-end gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Approve Qty (max {Math.min(r.requestedQuantity, r.donation?.remainingQuantity || r.requestedQuantity)})
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={r.requestedQuantity}
                        value={approvalQtyMap[r._id] ?? r.requestedQuantity}
                        onChange={(e) =>
                          setApprovalQtyMap((p) => ({ ...p, [r._id]: e.target.value }))
                        }
                        className="w-28 rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Response Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={responseNoteMap[r._id] || ''}
                        onChange={(e) =>
                          setResponseNoteMap((p) => ({ ...p, [r._id]: e.target.value }))
                        }
                        placeholder="Pickup gate or packing notes..."
                        className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleRespondRequest(r._id, 'approve')}
                        className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900 disabled:opacity-60"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleRespondRequest(r._id, 'reject')}
                        className="px-4 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'deliveries' ? (
        <div className="space-y-4">
          {deliveries.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="No deliveries scheduled yet"
              description="Approved requests that require volunteer pickup appear here for handoff confirmation."
            />
          ) : (
            deliveries.map((del) => (
              <div
                key={del._id}
                className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={del.status} />
                      <span className="text-xs text-slate-500">
                        Est. {del.estimatedDistanceKm} km
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {del.donation?.foodName}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Receiving NGO:{' '}
                      <strong>{del.ngo?.ngoProfile?.organizationName || del.ngo?.name}</strong>
                      {' · '}Volunteer:{' '}
                      <strong>
                        {del.volunteer
                          ? `${del.volunteer.name} (${del.volunteer.phone})`
                          : 'Awaiting volunteer acceptance'}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!del.donorPickupConfirmed && del.status !== 'cancelled' ? (
                      <button
                        type="button"
                        onClick={() => handleConfirmPickup(del._id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirm Pickup Handoff
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-forest-50 text-forest-800 text-xs font-semibold border border-forest-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Handoff Confirmed
                      </span>
                    )}

                    {del.status === 'delivered' && del.ngo ? (
                      <button
                        type="button"
                        onClick={() =>
                          setReviewConfig({
                            open: true,
                            donationId: del.donation?._id,
                            deliveryId: del._id,
                            requestId: del.request?._id,
                            revieweeId: del.ngo._id,
                            revieweeName:
                              del.ngo?.ngoProfile?.organizationName || del.ngo.name
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100"
                      >
                        <Star className="w-3.5 h-3.5" />
                        Review NGO
                      </button>
                    ) : null}
                  </div>
                </div>

                {del.proofOfDelivery?.url ? (
                  <div className="pt-2 border-t border-slate-100 flex items-center gap-3">
                    <img
                      src={resolveMediaUrl(del.proofOfDelivery.url)}
                      alt="Proof of delivery"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                    />
                    <div className="text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">Proof of Delivery Uploaded</p>
                      <p>{formatDateTime(del.proofOfDelivery.uploadedAt)}</p>
                    </div>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'notifications' ? (
        <NotificationsPanel notifications={notifications} onRefresh={loadAll} />
      ) : null}

      <DonationFormModal
        open={formOpen}
        editingDonation={editingDonation}
        onClose={() => {
          setFormOpen(false);
          setEditingDonation(null);
        }}
        onSuccess={loadAll}
      />

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Food Donation"
        description={`Are you sure you want to cancel "${cancelTarget?.foodName}"? Any pending requests or open deliveries will be notified.`}
        confirmLabel="Cancel Listing"
        confirmVariant="danger"
        loading={actionLoading}
        onConfirm={handleConfirmCancel}
        onClose={() => {
          setCancelTarget(null);
          setCancelReason('');
        }}
      >
        <input
          type="text"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder="Optional cancellation reason..."
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </ConfirmModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Listing"
        description={`Permanently delete "${deleteTarget?.foodName}"?`}
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={actionLoading}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

      <ReviewModal
        open={reviewConfig.open}
        donationId={reviewConfig.donationId}
        deliveryId={reviewConfig.deliveryId}
        requestId={reviewConfig.requestId}
        revieweeId={reviewConfig.revieweeId}
        revieweeName={reviewConfig.revieweeName}
        onClose={() => setReviewConfig({ open: false })}
        onSuccess={loadAll}
      />
    </DashboardLayout>
  );
}
