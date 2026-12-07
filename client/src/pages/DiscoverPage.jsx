import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  Map as MapIcon,
  LayoutGrid,
  Columns,
  LocateFixed,
  Sparkles,
  RotateCcw
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  BENGALURU_PRESETS,
  CATEGORY_LABELS,
  FOOD_TYPE_LABELS
} from '../constants/domain.js';
import DonationCard from '../components/donations/DonationCard.jsx';
import DonationMap from '../components/maps/DonationMap.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';

export default function DiscoverPage() {
  const { user } = useAuth();
  const isVerifiedNgo =
    user?.role === 'ngo' && user?.verificationStatus === 'verified';

  const [tab, setTab] = useState('all'); // 'all' | 'matches'
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'grid' | 'map'
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    q: '',
    category: '',
    foodType: '',
    excludeAllergen: '',
    radiusKm: '25',
    sort: 'newest',
    lat: user?.location?.coordinates?.[1] ?? 12.9716,
    lng: user?.location?.coordinates?.[0] ?? 77.5946
  });

  const fetchDonations = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      if (tab === 'matches' && isVerifiedNgo) {
        const { data } = await api.get('/donations/matches');
        setDonations(data.matches || []);
      } else {
        const params = new URLSearchParams();
        if (filters.q.trim()) params.set('q', filters.q.trim());
        if (filters.category) params.set('category', filters.category);
        if (filters.foodType) params.set('foodType', filters.foodType);
        if (filters.excludeAllergen) params.set('excludeAllergen', filters.excludeAllergen);
        if (filters.lat && filters.lng) {
          params.set('lat', String(filters.lat));
          params.set('lng', String(filters.lng));
          if (filters.radiusKm) params.set('radiusKm', filters.radiusKm);
        }
        params.set('sort', filters.sort);
        params.set('limit', '30');

        const { data } = await api.get(`/donations?${params.toString()}`);
        setDonations(data.donations || []);
      }
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to load surplus food listings.');
    } finally {
      setLoading(false);
    }
  }, [filters, tab, isVerifiedNgo]);

  useEffect(() => {
    fetchDonations();
  }, [fetchDonations]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setFilters((prev) => ({
        ...prev,
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
        sort: 'distance'
      }));
    });
  };

  const resetFilters = () => {
    setTab('all');
    setFilters({
      q: '',
      category: '',
      foodType: '',
      excludeAllergen: '',
      radiusKm: '',
      sort: 'newest',
      lat: 12.9716,
      lng: 77.5946
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
            Location-Based Food Discovery
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 mt-0.5">
            Surplus Food Map &amp; Directory
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isVerifiedNgo ? (
            <div className="inline-flex rounded-xl border border-forest-200 bg-forest-50 p-1">
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  tab === 'all'
                    ? 'bg-forest-800 text-white'
                    : 'text-forest-900 hover:bg-forest-100'
                }`}
              >
                All Surplus
              </button>
              <button
                type="button"
                onClick={() => setTab('matches')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  tab === 'matches'
                    ? 'bg-forest-800 text-white'
                    : 'text-forest-900 hover:bg-forest-100'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Smart Matches
              </button>
            </div>
          ) : null}

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'split' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              Split
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'map' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Map
            </button>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      {tab === 'all' ? (
        <div className="bg-white rounded-2xl border border-forest-100 shadow-card p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={filters.q}
                onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
                placeholder="Search food name, city, street..."
                className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2 text-sm focus:border-forest-700 focus:outline-none"
              />
            </div>

            <select
              value={filters.category}
              onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Categories</option>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <select
              value={filters.foodType}
              onChange={(e) => setFilters((p) => ({ ...p, foodType: e.target.value }))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Food Types</option>
              {Object.entries(FOOD_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <select
              value={filters.radiusKm}
              onChange={(e) => setFilters((p) => ({ ...p, radiusKm: e.target.value }))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Any Distance</option>
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="15">Within 15 km</option>
              <option value="25">Within 25 km</option>
              <option value="50">Within 50 km</option>
            </select>

            <select
              value={filters.sort}
              onChange={(e) => setFilters((p) => ({ ...p, sort: e.target.value }))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="newest">Sort: Newest</option>
              <option value="deadline">Sort: Soonest Deadline</option>
              <option value="distance">Sort: Nearest First</option>
              <option value="quantity">Sort: Highest Quantity</option>
              {isVerifiedNgo ? (
                <option value="matchScore">Sort: Best Smart Match</option>
              ) : null}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium inline-flex items-center gap-1 mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Area:
              </span>
              {BENGALURU_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setFilters((p) => ({ ...p, lat: preset.lat, lng: preset.lng }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-forest-50 text-forest-800 border border-forest-200 hover:bg-forest-100 font-medium"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleLocateMe}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold"
              >
                <LocateFixed className="w-3.5 h-3.5 text-forest-700" />
                Near Me
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={filters.excludeAllergen}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, excludeAllergen: e.target.value }))
                }
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs bg-white"
              >
                <option value="">Allergen Filter: None</option>
                <option value="dairy">Exclude Dairy</option>
                <option value="gluten">Exclude Gluten</option>
                <option value="nuts">Exclude Nuts</option>
                <option value="peanuts">Exclude Peanuts</option>
                <option value="eggs">Exclude Eggs</option>
              </select>

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-forest-50 border border-forest-200 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-forest-800 shrink-0" />
            <p className="text-sm text-forest-950">
              Showing active safety-verified donations ranked by{' '}
              <strong>Smart Match Score</strong> (Distance, Quantity Fit, Deadline &amp;
              Dietary Preferences).
            </p>
          </div>
        </div>
      )}

      {error ? (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      {loading ? (
        <LoadingSpinner label="Searching surplus food near you..." />
      ) : (
        <div
          className={
            viewMode === 'split'
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
              : 'space-y-6'
          }
        >
          {viewMode !== 'map' ? (
            <div className={viewMode === 'split' ? 'lg:col-span-7' : ''}>
              {donations.length === 0 ? (
                <EmptyState
                  title="No matching surplus food listings found"
                  description="Try widening your search radius or resetting category/allergen filters."
                  action={
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-4 py-2 rounded-xl bg-forest-800 text-white text-sm font-semibold"
                    >
                      Reset All Filters
                    </button>
                  }
                />
              ) : (
                <div
                  className={
                    viewMode === 'split'
                      ? 'grid grid-cols-1 md:grid-cols-2 gap-5'
                      : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
                  }
                >
                  {donations.map((donation) => (
                    <DonationCard
                      key={donation._id}
                      donation={donation}
                      showMatch={user?.role === 'ngo'}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {viewMode !== 'grid' ? (
            <div
              className={
                viewMode === 'split' ? 'lg:col-span-5 lg:sticky lg:top-20' : ''
              }
            >
              <DonationMap
                donations={donations}
                center={[Number(filters.lat) || 12.9716, Number(filters.lng) || 77.5946]}
                radiusKm={filters.radiusKm ? Number(filters.radiusKm) : null}
                showUserMarker={tab === 'all'}
                heightClass={viewMode === 'map' ? 'h-[620px]' : 'h-[560px]'}
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
