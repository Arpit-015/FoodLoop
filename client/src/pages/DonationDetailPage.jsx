import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Flag,
  MapPin,
  Package,
  Star,
  Thermometer,
  AlertTriangle,
  CheckCircle2,
  X
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  CATEGORY_LABELS,
  FOOD_TYPE_LABELS,
  STORAGE_CONDITION_LABELS,
  formatDateTime,
  formatDeadlineCountdown
} from '../constants/domain.js';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import SafetyBanner from '../components/common/SafetyBanner.jsx';
import MatchScoreCard from '../components/donations/MatchScoreCard.jsx';
import ClaimModal from '../components/donations/ClaimModal.jsx';
import DonationMap from '../components/maps/DonationMap.jsx';

export default function DonationDetailPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [donation, setDonation] = useState(null);
  const [donorReviews, setDonorReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [claimOpen, setClaimOpen] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({
    reason: 'food_safety_concern',
    severity: 'medium',
    description: ''
  });
  const [submittingReport, setSubmittingReport] = useState(false);

  const loadDonation = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/donations/${id}`);
      setDonation(data.donation);

      if (data.donation?.donor?._id) {
        const revRes = await api.get(`/reviews/user/${data.donation.donor._id}`);
        setDonorReviews(revRes.data.reviews || []);
      }
    } catch (err) {
      setError(err.friendlyMessage || 'Could not load donation details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDonation();
  }, [loadDonation]);

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      await api.post('/reports', {
        targetType: 'donation',
        targetId: donation._id,
        ...reportForm
      });
      toast.success('Safety/moderation report submitted to administrators.');
      setReportOpen(false);
      setReportForm({ reason: 'food_safety_concern', severity: 'medium', description: '' });
      loadDonation();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) return <LoadingSpinner fullScreen label="Loading donation details..." />;

  if (error || !donation) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-lg font-bold text-rose-700">{error || 'Donation not found.'}</p>
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-forest-800 text-white text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Discover
        </Link>
      </div>
    );
  }

  const imageUrl = donation.images?.[0]?.url
    ? resolveMediaUrl(donation.images[0].url)
    : resolveMediaUrl('/assets/demo/cooked-meals.svg');

  const coords = donation.location?.coordinates || [77.5946, 12.9716];
  const canNgoRequest =
    user?.role === 'ngo' &&
    user?.verificationStatus === 'verified' &&
    ['available', 'requested', 'reserved'].includes(donation.status) &&
    donation.remainingQuantity > 0 &&
    new Date(donation.consumeBefore) > new Date() &&
    !donation.myRequest;

  const allergens = (donation.allergens || []).filter((a) => a && a !== 'none');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/discover"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 hover:text-forest-950"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Food Discovery
        </Link>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <Flag className="w-3.5 h-3.5" />
            Report Listing Issue
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-3xl border border-forest-100 shadow-card overflow-hidden">
            <div className="h-72 sm:h-80 bg-forest-50 relative">
              <img
                src={imageUrl}
                alt={donation.foodName}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                <StatusBadge status={donation.status} />
                <span className="px-3 py-1 rounded-full bg-white/95 text-forest-900 text-xs font-bold shadow-xs">
                  {FOOD_TYPE_LABELS[donation.foodType]}
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-forest-700">
                  {CATEGORY_LABELS[donation.category]}
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1">
                  {donation.foodName}
                </h1>
                {donation.description ? (
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {donation.description}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-sm">
                <div className="p-3.5 rounded-2xl bg-forest-50 border border-forest-100">
                  <p className="text-xs text-slate-500 font-medium">Available Quantity</p>
                  <p className="text-lg font-extrabold text-forest-900 mt-0.5">
                    {donation.remainingQuantity} / {donation.quantity} {donation.unit}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-forest-50 border border-forest-100">
                  <p className="text-xs text-slate-500 font-medium">Est. Meals</p>
                  <p className="text-lg font-extrabold text-forest-900 mt-0.5">
                    ~{donation.estimatedMeals} meals
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 col-span-2 sm:col-span-1">
                  <p className="text-xs text-amber-800 font-medium">Deadline</p>
                  <p className="text-lg font-extrabold text-amber-950 mt-0.5">
                    {formatDeadlineCountdown(donation.consumeBefore)}
                  </p>
                </div>
              </div>

              {/* Food Safety Metadata */}
              <div className="rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Food Safety &amp; Handling Metadata
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700">
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-forest-700 shrink-0" />
                    <span>
                      <strong>Prepared:</strong> {formatDateTime(donation.preparationTime)}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>Consume Before:</strong>{' '}
                      {formatDateTime(donation.consumeBefore)}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Thermometer className="w-4 h-4 text-forest-700 shrink-0" />
                    <span>
                      <strong>Storage:</strong>{' '}
                      {STORAGE_CONDITION_LABELS[donation.storageCondition]}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-forest-700 shrink-0" />
                    <span>
                      <strong>Packaging:</strong> {donation.packagingType}
                    </span>
                  </p>
                </div>

                {allergens.length > 0 ? (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    Declared Allergens: {allergens.join(', ')}
                  </div>
                ) : (
                  <div className="rounded-xl bg-forest-50 border border-forest-100 px-3.5 py-2 text-xs font-semibold text-forest-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-forest-700 shrink-0" />
                    No common allergens declared by donor
                  </div>
                )}
              </div>

              <SafetyBanner />
            </div>
          </div>

          {user?.role === 'ngo' && donation.matchScore ? (
            <MatchScoreCard matchScore={donation.matchScore} />
          ) : null}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Action Card */}
          <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Donor &amp; Pickup Info</h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900">
                  {donation.donor?.donorProfile?.organizationName || donation.donor?.name}
                </p>
                <p className="text-xs text-slate-500 capitalize">
                  {donation.donor?.donorProfile?.donorType?.replace('_', ' ')} · Verified Donor
                </p>
              </div>
              {donation.donor?.averageRating > 0 ? (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  {donation.donor.averageRating} ({donation.donor.totalRatings})
                </div>
              ) : null}
            </div>

            <div className="text-sm text-slate-600 space-y-1 bg-slate-50 rounded-2xl p-4">
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-forest-700 shrink-0 mt-0.5" />
                <span>
                  {donation.pickupAddress?.street}, {donation.pickupAddress?.city}
                  {donation.pickupAddress?.postalCode
                    ? ` - ${donation.pickupAddress.postalCode}`
                    : ''}
                </span>
              </p>
              {donation.pickupAddress?.instructions ? (
                <p className="text-xs text-slate-500 pl-6">
                  Pickup note: {donation.pickupAddress.instructions}
                </p>
              ) : null}
            </div>

            {canNgoRequest ? (
              <button
                type="button"
                onClick={() => setClaimOpen(true)}
                className="w-full py-3.5 px-5 rounded-xl bg-forest-800 text-white font-bold text-sm hover:bg-forest-900 shadow-xs transition-colors"
              >
                Request Surplus Food ({donation.remainingQuantity} {donation.unit} left)
              </button>
            ) : donation.myRequest ? (
              <div className="rounded-xl bg-forest-50 border border-forest-200 p-3.5 text-sm flex items-center justify-between">
                <span className="font-semibold text-forest-950">
                  Your Request ({donation.myRequest.requestedQuantity} {donation.unit})
                </span>
                <StatusBadge status={donation.myRequest.status} />
              </div>
            ) : !isAuthenticated ? (
              <Link
                to="/login"
                className="block w-full text-center py-3 px-4 rounded-xl bg-forest-800 text-white font-semibold text-sm hover:bg-forest-900"
              >
                Sign in as Verified NGO to Request
              </Link>
            ) : user?.role === 'ngo' && user?.verificationStatus !== 'verified' ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                Your NGO account is pending admin verification before claiming food.
              </p>
            ) : null}
          </div>

          <DonationMap
            donations={[donation]}
            center={[coords[1], coords[0]]}
            zoom={14}
            heightClass="h-64"
          />

          {/* Donor Reviews */}
          <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Recent Donor Feedback</h2>
            {donorReviews.length === 0 ? (
              <p className="text-xs text-slate-500">No reviews recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {donorReviews.slice(0, 4).map((rev) => (
                  <div
                    key={rev._id}
                    className="rounded-xl bg-forest-50/60 border border-forest-100 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        {rev.reviewer?.ngoProfile?.organizationName || rev.reviewer?.name}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        {rev.rating}/5
                      </span>
                    </div>
                    {rev.comment ? <p className="text-slate-600">{rev.comment}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ClaimModal
        open={claimOpen}
        donation={donation}
        onClose={() => setClaimOpen(false)}
        onSuccess={() => loadDonation()}
      />

      {reportOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 relative">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-slate-900">Report Safety or Listing Concern</h3>
            <form onSubmit={handleReportSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason
                </label>
                <select
                  value={reportForm.reason}
                  onChange={(e) =>
                    setReportForm((p) => ({ ...p, reason: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="food_safety_concern">Food Safety Concern</option>
                  <option value="expired_food">Expired Food Listed</option>
                  <option value="misleading_quantity">Misleading Quantity</option>
                  <option value="fake_listing">Fake Listing</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Severity
                </label>
                <select
                  value={reportForm.severity}
                  onChange={(e) =>
                    setReportForm((p) => ({ ...p, severity: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Details (min 10 characters)
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={reportForm.description}
                  onChange={(e) =>
                    setReportForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Describe the concern clearly..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60"
                >
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
