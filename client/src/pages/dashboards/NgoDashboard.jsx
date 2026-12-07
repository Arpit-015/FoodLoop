import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardList,
  Compass,
  Sparkles,
  Star,
  Truck
} from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../constants/domain.js';
import DashboardLayout from '../../components/dashboard/DashboardLayout.jsx';
import AnalyticsChartsPanel from '../../components/dashboard/AnalyticsChartsPanel.jsx';
import NotificationsPanel from '../../components/dashboard/NotificationsPanel.jsx';
import DonationCard from '../../components/donations/DonationCard.jsx';
import ClaimModal from '../../components/donations/ClaimModal.jsx';
import ReviewModal from '../../components/dashboard/ReviewModal.jsx';
import ConfirmModal from '../../components/common/ConfirmModal.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';

export default function NgoDashboard() {
  const { user, unreadNotifications, setUnreadNotifications } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [matches, setMatches] = useState([]);
  const [requests, setRequests] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [claimDonation, setClaimDonation] = useState(null);
  const [confirmReceiptTarget, setConfirmReceiptTarget] = useState(null);
  const [receiptFeedback, setReceiptFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewConfig, setReviewConfig] = useState({ open: false });

  const isVerified = user?.verificationStatus === 'verified';

  const loadAll = useCallback(async () => {
    try {
      const calls = [
        api.get('/analytics/overview'),
        api.get('/requests/my'),
        api.get('/deliveries/my'),
        api.get('/notifications?limit=25')
      ];
      if (isVerified) {
        calls.push(api.get('/donations/matches'));
      }

      const [statsRes, reqRes, delRes, notifRes, matchRes] = await Promise.all(calls);
      setAnalytics(statsRes.data.analytics);
      setRequests(reqRes.data.requests || []);
      setDeliveries(delRes.data.deliveries || []);
      setNotifications(notifRes.data.notifications || []);
      setUnreadNotifications(notifRes.data.unreadCount || 0);
      if (matchRes) {
        setMatches(matchRes.data.matches || []);
      }
    } catch (err) {
      toast.error(err.friendlyMessage || 'Failed to load NGO workspace.');
    } finally {
      setLoading(false);
    }
  }, [isVerified, setUnreadNotifications, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRealtime = useCallback(
    (eventName) => {
      if (
        [
          'notification:new',
          'donation:created',
          'request:updated',
          'delivery:updated',
          'account:verification'
        ].includes(eventName)
      ) {
        loadAll();
      }
    },
    [loadAll]
  );

  const handleCancelRequest = async (id) => {
    try {
      await api.patch(`/requests/${id}/cancel`);
      toast.success('Request cancelled.');
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not cancel request.');
    }
  };

  const handleConfirmReceipt = async () => {
    if (!confirmReceiptTarget) return;
    setSubmitting(true);
    try {
      await api.patch(`/requests/${confirmReceiptTarget._id}/confirm-receipt`, {
        receiptSafetyFeedback:
          receiptFeedback || 'Food inspected at handoff — temperature and packaging acceptable.'
      });
      toast.success('Food receipt confirmed!');
      setConfirmReceiptTarget(null);
      setReceiptFeedback('');
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not confirm receipt.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeReqCount = requests.filter((r) =>
    ['pending', 'approved'].includes(r.status)
  ).length;
  const activeDeliveryCount = deliveries.filter(
    (d) => !['delivered', 'cancelled'].includes(d.status)
  ).length;

  const navItems = [
    { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
    { id: 'matches', label: 'Smart Matches', icon: Sparkles, badge: matches.length },
    {
      id: 'requests',
      label: 'My Requests',
      icon: ClipboardList,
      badge: activeReqCount
    },
    {
      id: 'deliveries',
      label: 'Incoming Deliveries',
      icon: Truck,
      badge: activeDeliveryCount
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications
    }
  ];

  const summary = analytics?.summary || {};

  return (
    <DashboardLayout
      title="NGO & Receiver Workspace"
      subtitle="Review smart food matches, track active claims, confirm handoff safety, and rate deliveries."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRealtimeEvent={handleRealtime}
      headerActions={
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-forest-800 text-white text-sm font-bold hover:bg-forest-900"
        >
          <Compass className="w-4 h-4" />
          Browse Map &amp; Filters
        </Link>
      }
    >
      {loading ? <LoadingSpinner label="Loading NGO workspace..." /> : null}

      {!loading && activeTab === 'overview' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Meals Received</p>
              <p className="text-2xl font-extrabold text-forest-800 mt-1">
                {summary.estimatedMealsRedistributed ?? 0}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Fulfilled Receipts</p>
              <p className="text-2xl font-extrabold text-slate-950 mt-1">
                {summary.fulfilledRequests ?? 0}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Pending Approval</p>
              <p className="text-2xl font-extrabold text-amber-700 mt-1">
                {summary.pendingRequests ?? 0}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Approved In-Progress</p>
              <p className="text-2xl font-extrabold text-slate-950 mt-1">
                {summary.approvedRequests ?? 0}
              </p>
            </div>
          </div>

          <AnalyticsChartsPanel analytics={analytics} />
        </div>
      ) : null}

      {!loading && activeTab === 'matches' ? (
        <div className="space-y-4">
          {!isVerified ? (
            <EmptyState
              icon={Sparkles}
              title="Verification required for Smart Matches"
              description="Once an administrator verifies your NGO account, ranked safety-checked food matches will appear here."
            />
          ) : matches.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No active matches right now"
              description="Check back shortly or browse the full discovery map."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {matches.map((item) => (
                <div key={item._id} className="space-y-2">
                  <DonationCard donation={item} showMatch />
                  <div className="bg-white rounded-2xl border border-forest-100 p-4 text-xs text-slate-600 space-y-2">
                    <p>{item.matchScore?.explanation}</p>
                    <button
                      type="button"
                      onClick={() => setClaimDonation(item)}
                      className="w-full py-2 rounded-xl bg-forest-50 text-forest-900 border border-forest-200 font-bold hover:bg-forest-100"
                    >
                      Quick Request ({item.remainingQuantity} {item.unit} left)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'requests' ? (
        <div className="space-y-4">
          {requests.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="You haven't requested any donations yet"
              description="Explore Smart Matches or the live map to claim surplus food for your community."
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
                      {r.delivery ? <StatusBadge status={r.delivery.status} /> : null}
                      <span className="text-xs text-slate-500">
                        {formatDateTime(r.createdAt)}
                      </span>
                    </div>
                    <Link
                      to={`/donations/${r.donation?._id}`}
                      className="text-base font-bold text-slate-900 hover:text-forest-800 mt-1 block"
                    >
                      {r.donation?.foodName || 'Food Donation'}
                    </Link>
                    <p className="text-xs text-slate-600">
                      Donor:{' '}
                      <strong>
                        {r.donor?.donorProfile?.organizationName || r.donor?.name}
                      </strong>{' '}
                      · Requested: {r.requestedQuantity} {r.donation?.unit}
                      {r.approvedQuantity
                        ? ` · Approved: ${r.approvedQuantity} ${r.donation?.unit}`
                        : ''}
                    </p>
                    {r.donorResponseNote ? (
                      <p className="text-xs text-slate-600 mt-1 bg-slate-50 rounded-lg px-3 py-1.5">
                        Donor note: {r.donorResponseNote}
                      </p>
                    ) : null}
                    {r.delivery?.volunteer ? (
                      <p className="text-xs text-forest-800 font-semibold mt-1">
                        Assigned Volunteer: {r.delivery.volunteer.name} (
                        {r.delivery.volunteer.phone})
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {r.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => handleCancelRequest(r._id)}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                      >
                        Cancel Request
                      </button>
                    ) : null}

                    {r.status === 'approved' && !r.receiptConfirmedByNgo ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReceiptTarget(r)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirm Receipt
                      </button>
                    ) : null}

                    {r.status === 'fulfilled' ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setReviewConfig({
                              open: true,
                              donationId: r.donation?._id,
                              deliveryId: r.delivery?._id,
                              requestId: r._id,
                              revieweeId: r.donor?._id,
                              revieweeName:
                                r.donor?.donorProfile?.organizationName || r.donor?.name
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Review Donor
                        </button>
                        {r.delivery?.volunteer ? (
                          <button
                            type="button"
                            onClick={() =>
                              setReviewConfig({
                                open: true,
                                donationId: r.donation?._id,
                                deliveryId: r.delivery._id,
                                requestId: r._id,
                                revieweeId: r.delivery.volunteer._id,
                                revieweeName: r.delivery.volunteer.name
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-forest-200 bg-forest-50 text-forest-900 text-xs font-semibold hover:bg-forest-100"
                          >
                            <Star className="w-3.5 h-3.5" />
                            Review Volunteer
                          </button>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </div>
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
              title="No deliveries yet"
              description="When a donor approves your request with volunteer delivery, tracking updates appear here."
            />
          ) : (
            deliveries.map((del) => (
              <div
                key={del._id}
                className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <StatusBadge status={del.status} />
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {del.donation?.foodName}
                    </h3>
                    <p className="text-xs text-slate-600">
                      From: {del.pickupAddressText} → To: {del.dropoffAddressText} (
                      {del.estimatedDistanceKm} km)
                    </p>
                  </div>
                  {del.volunteer ? (
                    <div className="text-xs text-right">
                      <p className="font-bold text-slate-900">{del.volunteer.name}</p>
                      <p className="text-slate-500">{del.volunteer.phone}</p>
                    </div>
                  ) : null}
                </div>

                {del.proofOfDelivery?.url ? (
                  <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                    <img
                      src={resolveMediaUrl(del.proofOfDelivery.url)}
                      alt="Proof of delivery"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                    />
                    <p className="text-xs text-slate-600">
                      Proof uploaded {formatDateTime(del.proofOfDelivery.uploadedAt)}
                    </p>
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

      <ClaimModal
        open={Boolean(claimDonation)}
        donation={claimDonation}
        onClose={() => setClaimDonation(null)}
        onSuccess={loadAll}
      />

      <ConfirmModal
        open={Boolean(confirmReceiptTarget)}
        title="Confirm Food Receipt & Condition"
        description={`Confirm you inspected "${confirmReceiptTarget?.donation?.foodName}" (${confirmReceiptTarget?.approvedQuantity} ${confirmReceiptTarget?.donation?.unit}) for freshness, packaging, and temperature before distribution.`}
        confirmLabel="Confirm Safe Receipt"
        loading={submitting}
        onConfirm={handleConfirmReceipt}
        onClose={() => {
          setConfirmReceiptTarget(null);
          setReceiptFeedback('');
        }}
      >
        <textarea
          rows={2}
          value={receiptFeedback}
          onChange={(e) => setReceiptFeedback(e.target.value)}
          placeholder="Inspection note (e.g., Delivered warm, sealed trays intact)..."
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </ConfirmModal>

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
