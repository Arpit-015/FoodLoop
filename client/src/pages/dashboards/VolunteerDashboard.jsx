import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  History,
  MapPin,
  Navigation,
  Star,
  Truck
} from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  STORAGE_CONDITION_LABELS,
  formatDateTime,
  formatDeadlineCountdown
} from '../../constants/domain.js';
import DashboardLayout from '../../components/dashboard/DashboardLayout.jsx';
import AnalyticsChartsPanel from '../../components/dashboard/AnalyticsChartsPanel.jsx';
import NotificationsPanel from '../../components/dashboard/NotificationsPanel.jsx';
import ReviewModal from '../../components/dashboard/ReviewModal.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';

export default function VolunteerDashboard() {
  const { user, setUser, unreadNotifications, setUnreadNotifications } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [volDash, setVolDash] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [availableDeliveries, setAvailableDeliveries] = useState([]);
  const [myDeliveries, setMyDeliveries] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [proofFiles, setProofFiles] = useState({});
  const [proofPreviews, setProofPreviews] = useState({});
  const [notesMap, setNotesMap] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [reviewConfig, setReviewConfig] = useState({ open: false });

  const loadAll = useCallback(async () => {
    try {
      const [dashRes, statsRes, availRes, myRes, notifRes] = await Promise.all([
        api.get('/volunteers/dashboard'),
        api.get('/analytics/overview'),
        api.get('/deliveries/available'),
        api.get('/deliveries/my'),
        api.get('/notifications?limit=25')
      ]);
      setVolDash(dashRes.data.dashboard);
      setAnalytics(statsRes.data.analytics);
      setAvailableDeliveries(availRes.data.deliveries || []);
      setMyDeliveries(myRes.data.deliveries || []);
      setNotifications(notifRes.data.notifications || []);
      setUnreadNotifications(notifRes.data.unreadCount || 0);
    } catch (err) {
      toast.error(err.friendlyMessage || 'Failed to load volunteer workspace.');
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    return () => {
      Object.values(proofPreviews).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [proofPreviews]);

  const handleRealtime = useCallback(
    (eventName) => {
      if (
        ['notification:new', 'delivery:available', 'delivery:updated'].includes(eventName)
      ) {
        loadAll();
      }
    },
    [loadAll]
  );

  const handleAvailabilityChange = async (availabilityStatus) => {
    try {
      const { data } = await api.patch('/volunteers/availability', {
        availabilityStatus
      });
      setUser(data.user);
      toast.success(`Availability updated to ${availabilityStatus}.`);
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not update availability.');
    }
  };

  const handleAccept = async (deliveryId) => {
    setBusyId(deliveryId);
    try {
      await api.post(`/deliveries/${deliveryId}/accept`);
      toast.success('Delivery assignment accepted!');
      setActiveTab('active');
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not accept assignment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleProofSelect = (deliveryId, file) => {
    if (!file) return;
    setProofPreviews((prev) => {
      if (prev[deliveryId]) URL.revokeObjectURL(prev[deliveryId]);
      return { ...prev, [deliveryId]: URL.createObjectURL(file) };
    });
    setProofFiles((prev) => ({ ...prev, [deliveryId]: file }));
  };

  const handleUpdateStatus = async (deliveryId, nextStatus) => {
    setBusyId(deliveryId);
    try {
      const fd = new FormData();
      fd.append('status', nextStatus);
      if (notesMap[deliveryId]) {
        fd.append('notes', notesMap[deliveryId]);
      }
      if (proofFiles[deliveryId]) {
        fd.append('proof', proofFiles[deliveryId]);
      }

      await api.patch(`/deliveries/${deliveryId}/status`, fd);
      toast.success(`Delivery updated to ${nextStatus.replace('_', ' ')}!`);
      loadAll();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not update delivery status.');
    } finally {
      setBusyId(null);
    }
  };

  const activeDeliveries = myDeliveries.filter((d) =>
    ['assigned', 'picked_up', 'in_transit'].includes(d.status)
  );
  const completedDeliveries = myDeliveries.filter((d) => d.status === 'delivered');
  const currentAvail =
    volDash?.availabilityStatus || user?.volunteerProfile?.availabilityStatus || 'available';

  const navItems = [
    { id: 'overview', label: 'Overview & Stats', icon: BarChart3 },
    {
      id: 'available',
      label: 'Available Pickups',
      icon: Navigation,
      badge: availableDeliveries.length
    },
    {
      id: 'active',
      label: 'Active Deliveries',
      icon: Truck,
      badge: activeDeliveries.length
    },
    {
      id: 'history',
      label: 'Delivery History',
      icon: History,
      badge: completedDeliveries.length
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications
    }
  ];

  return (
    <DashboardLayout
      title="Volunteer Logistics Workspace"
      subtitle="Claim nearby food pickup routes, update delivery milestones, and upload handoff proof."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRealtimeEvent={handleRealtime}
      headerActions={
        <div className="inline-flex items-center gap-1 rounded-xl border border-forest-200 bg-forest-50 p-1">
          {['available', 'busy', 'offline'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleAvailabilityChange(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors ${
                currentAvail === st
                  ? 'bg-forest-800 text-white'
                  : 'text-forest-900 hover:bg-forest-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      }
    >
      {loading ? <LoadingSpinner label="Loading volunteer portal..." /> : null}

      {!loading && activeTab === 'overview' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Open Pickups Nearby</p>
              <p className="text-2xl font-extrabold text-forest-800 mt-1">
                {availableDeliveries.length}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Active Assignments</p>
              <p className="text-2xl font-extrabold text-amber-700 mt-1">
                {activeDeliveries.length}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Completed Deliveries</p>
              <p className="text-2xl font-extrabold text-slate-950 mt-1">
                {volDash?.completedDeliveriesCount ?? completedDeliveries.length}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-5">
              <p className="text-xs font-semibold text-slate-500">Distance Covered</p>
              <p className="text-2xl font-extrabold text-slate-950 mt-1">
                {volDash?.totalDistanceKm ?? 0} km
              </p>
            </div>
          </div>

          <AnalyticsChartsPanel analytics={analytics} />
        </div>
      ) : null}

      {!loading && activeTab === 'available' ? (
        <div className="space-y-4">
          {availableDeliveries.length === 0 ? (
            <EmptyState
              icon={Navigation}
              title="No open delivery pickups right now"
              description="Approved food requests needing volunteer transport appear here sorted by proximity."
            />
          ) : (
            availableDeliveries.map((del) => (
              <div
                key={del._id}
                className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 flex flex-col sm:flex-row justify-between gap-4 items-start"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={del.status} />
                    {del.distanceToPickupKm !== null &&
                    del.distanceToPickupKm !== undefined ? (
                      <span className="text-xs font-bold text-forest-800 bg-forest-50 border border-forest-200 px-2.5 py-0.5 rounded-full">
                        {del.distanceToPickupKm} km to pickup
                      </span>
                    ) : null}
                    <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      {formatDeadlineCountdown(del.donation?.consumeBefore)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {del.donation?.foodName}
                  </h3>
                  <p className="text-xs text-slate-600">
                    Storage:{' '}
                    {STORAGE_CONDITION_LABELS[del.donation?.storageCondition] ||
                      del.donation?.storageCondition}{' '}
                    · Route Distance: ~{del.estimatedDistanceKm} km
                  </p>
                  <div className="text-xs text-slate-700 space-y-1 pt-1">
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-forest-700 shrink-0 mt-0.5" />
                      <span>
                        <strong>Pickup:</strong> {del.donor?.donorProfile?.organizationName || del.donor?.name} —{' '}
                        {del.pickupAddressText}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Dropoff:</strong> {del.ngo?.ngoProfile?.organizationName || del.ngo?.name} —{' '}
                        {del.dropoffAddressText}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyId === del._id}
                  onClick={() => handleAccept(del._id)}
                  className="shrink-0 px-5 py-2.5 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900 disabled:opacity-60"
                >
                  {busyId === del._id ? 'Claiming...' : 'Accept Assignment'}
                </button>
              </div>
            ))
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'active' ? (
        <div className="space-y-4">
          {activeDeliveries.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="No active delivery assignments"
              description="Accept a pickup from Available Pickups to begin a delivery."
            />
          ) : (
            activeDeliveries.map((del) => (
              <div
                key={del._id}
                className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={del.status} />
                      {del.donorPickupConfirmed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 bg-forest-50 border border-forest-200 px-2.5 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Donor Confirmed Handoff
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-amber-700">
                          Awaiting donor handoff confirmation
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {del.donation?.foodName}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      <strong>Pickup:</strong> {del.pickupAddressText} ({del.donor?.phone})
                      <br />
                      <strong>Dropoff:</strong> {del.dropoffAddressText} ({del.ngo?.phone})
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Delivery Note
                    </label>
                    <input
                      type="text"
                      value={notesMap[del._id] || ''}
                      onChange={(e) =>
                        setNotesMap((p) => ({ ...p, [del._id]: e.target.value }))
                      }
                      placeholder="E.g., Temperature checked, handed to supervisor..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Proof of Delivery Photo (JPEG/PNG/WEBP)
                    </label>
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-forest-200 bg-forest-50 text-xs font-semibold text-forest-900 cursor-pointer hover:bg-forest-100">
                      <Camera className="w-4 h-4" />
                      {proofFiles[del._id]?.name || 'Select Proof Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                          handleProofSelect(del._id, e.target.files?.[0])
                        }
                        className="hidden"
                      />
                    </label>
                    {proofPreviews[del._id] ? (
                      <img
                        src={proofPreviews[del._id]}
                        alt="Proof preview"
                        className="mt-2 h-16 w-24 object-cover rounded-lg border border-slate-200"
                      />
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {del.status === 'assigned' ? (
                    <button
                      type="button"
                      disabled={busyId === del._id}
                      onClick={() => handleUpdateStatus(del._id, 'picked_up')}
                      className="px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-bold hover:bg-indigo-800 disabled:opacity-60"
                    >
                      Mark Picked Up
                    </button>
                  ) : null}

                  {del.status === 'picked_up' ? (
                    <button
                      type="button"
                      disabled={busyId === del._id}
                      onClick={() => handleUpdateStatus(del._id, 'in_transit')}
                      className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold hover:bg-sky-800 disabled:opacity-60"
                    >
                      Mark In Transit
                    </button>
                  ) : null}

                  {['picked_up', 'in_transit'].includes(del.status) ? (
                    <button
                      type="button"
                      disabled={busyId === del._id}
                      onClick={() => handleUpdateStatus(del._id, 'delivered')}
                      className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900 disabled:opacity-60"
                    >
                      Mark Delivered
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'history' ? (
        <div className="space-y-4">
          {completedDeliveries.length === 0 ? (
            <EmptyState
              icon={History}
              title="No completed deliveries yet"
              description="Finished deliveries with proof photos and NGO confirmations appear here."
            />
          ) : (
            completedDeliveries.map((del) => (
              <div
                key={del._id}
                className="bg-white rounded-2xl border border-forest-100 shadow-card p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={del.status} />
                    <span className="text-xs text-slate-500">
                      Delivered {formatDateTime(del.deliveredAt)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {del.donation?.foodName}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {del.donor?.donorProfile?.organizationName || del.donor?.name} →{' '}
                    {del.ngo?.ngoProfile?.organizationName || del.ngo?.name} (
                    {del.estimatedDistanceKm} km)
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {del.proofOfDelivery?.url ? (
                    <img
                      src={resolveMediaUrl(del.proofOfDelivery.url)}
                      alt="Delivery proof"
                      className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                    />
                  ) : null}
                  {del.ngo ? (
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
            ))
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'notifications' ? (
        <NotificationsPanel notifications={notifications} onRefresh={loadAll} />
      ) : null}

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
