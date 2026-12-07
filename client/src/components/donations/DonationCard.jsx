import { Link } from 'react-router-dom';
import {
  Clock,
  MapPin,
  Sparkles,
  Utensils,
  Thermometer,
  Star,
  AlertTriangle
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  FOOD_TYPE_LABELS,
  STORAGE_CONDITION_LABELS,
  formatDeadlineCountdown
} from '../../constants/domain.js';
import { resolveMediaUrl } from '../../services/api.js';
import StatusBadge from '../common/StatusBadge.jsx';

export default function DonationCard({ donation, showMatch = false }) {
  const imageUrl = donation.images?.[0]?.url
    ? resolveMediaUrl(donation.images[0].url)
    : resolveMediaUrl('/assets/demo/cooked-meals.svg');

  const donorOrg =
    donation.donor?.donorProfile?.organizationName || donation.donor?.name || 'Verified Donor';

  const countdown = formatDeadlineCountdown(donation.consumeBefore);
  const isUrgent =
    donation.consumeBefore &&
    new Date(donation.consumeBefore).getTime() - Date.now() < 4 * 3600 * 1000;

  const foodTypeColor =
    donation.foodType === 'vegan'
      ? 'bg-emerald-100 text-emerald-800'
      : donation.foodType === 'veg'
        ? 'bg-green-100 text-green-800'
        : 'bg-orange-100 text-orange-800';

  const allergens = (donation.allergens || []).filter((a) => a && a !== 'none');

  return (
    <article className="bg-white rounded-2xl border border-forest-100 shadow-card hover:shadow-md transition-all flex flex-col overflow-hidden group">
      <div className="relative h-44 bg-forest-50 overflow-hidden">
        <img
          src={imageUrl}
          alt={donation.foodName}
          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <StatusBadge status={donation.status} />
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${foodTypeColor}`}>
            {FOOD_TYPE_LABELS[donation.foodType] || donation.foodType}
          </span>
        </div>

        {showMatch && donation.matchScore?.eligible ? (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-forest-900/90 text-white text-xs font-bold shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-forest-300" />
            {donation.matchScore.totalScore}% Match
          </div>
        ) : null}

        <div
          className={`absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold backdrop-blur-xs ${
            isUrgent
              ? 'bg-amber-950/85 text-amber-100'
              : 'bg-slate-900/75 text-white'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          {countdown}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-forest-700">
            {CATEGORY_LABELS[donation.category] || donation.category}
          </span>
          {donation.distanceKm !== null && donation.distanceKm !== undefined ? (
            <span className="text-xs font-semibold text-slate-500">
              {donation.distanceKm} km away
            </span>
          ) : null}
        </div>

        <h3 className="text-base font-bold text-slate-900 mt-1 line-clamp-2">
          {donation.foodName}
        </h3>

        <p className="text-xs text-slate-500 mt-1 flex items-center justify-between gap-2">
          <span className="truncate font-medium text-slate-700">{donorOrg}</span>
          {donation.donor?.averageRating > 0 ? (
            <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
              {donation.donor.averageRating}
            </span>
          ) : null}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600 bg-forest-50/70 rounded-xl p-3 border border-forest-100">
          <div className="flex items-center gap-1.5">
            <Utensils className="w-3.5 h-3.5 text-forest-700 shrink-0" />
            <span>
              <strong className="text-slate-900">{donation.remainingQuantity}</strong> /{' '}
              {donation.quantity} {donation.unit}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-forest-700 shrink-0" />
            <span className="truncate">{donation.pickupAddress?.city || 'Bengaluru'}</span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5">
            <Thermometer className="w-3.5 h-3.5 text-forest-700 shrink-0" />
            <span className="truncate">
              {STORAGE_CONDITION_LABELS[donation.storageCondition] || donation.storageCondition}
            </span>
          </div>
        </div>

        {allergens.length > 0 ? (
          <p className="mt-2.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
            Contains: {allergens.join(', ')}
          </p>
        ) : null}

        <div className="mt-auto pt-4">
          <Link
            to={`/donations/${donation._id}`}
            className="block w-full text-center py-2.5 px-4 rounded-xl bg-forest-800 text-white text-sm font-semibold hover:bg-forest-900 transition-colors"
          >
            View Details &amp; Request
          </Link>
        </div>
      </div>
    </article>
  );
}
