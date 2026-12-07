import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Leaf,
  MapPin,
  ShieldCheck,
  Sparkles,
  Truck,
  UtensilsCrossed
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import DonationCard from '../components/donations/DonationCard.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import SafetyBanner from '../components/common/SafetyBanner.jsx';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [stats, setStats] = useState(null);
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadLandingData() {
      try {
        const [statsRes, featuredRes] = await Promise.all([
          api.get('/analytics/public'),
          api.get('/donations/featured')
        ]);
        if (!active) return;
        setStats(statsRes.data.stats);
        setFeatured(featuredRes.data.donations || []);
      } catch (err) {
        if (active) setError(err.friendlyMessage || 'Could not load live platform metrics.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLandingData();
    return () => {
      active = false;
    };
  }, []);

  const impactItems = [
    {
      label: 'Estimated Meals Redistributed',
      value: stats?.estimatedMealsRedistributed ?? 0,
      icon: UtensilsCrossed
    },
    {
      label: 'Successful Deliveries',
      value: stats?.successfulDeliveries ?? 0,
      icon: Truck
    },
    {
      label: 'Total Surplus Listings',
      value: stats?.totalDonations ?? 0,
      icon: Leaf
    },
    {
      label: 'Verified Donors & NGOs',
      value: (stats?.activeDonors ?? 0) + (stats?.verifiedNgos ?? 0),
      icon: HeartHandshake
    }
  ];

  const steps = [
    {
      title: 'List Surplus Safely',
      desc: 'Restaurants, hostels, canteens, and events publish surplus food with prep time, storage temperature, allergens, and consume-before deadlines.',
      icon: ShieldCheck
    },
    {
      title: 'Smart Match & Request',
      desc: 'Verified NGOs discover nearby donations on OpenStreetMap or use normalized match scores to claim full or partial quantities.',
      icon: Sparkles
    },
    {
      title: 'Volunteer Coordination',
      desc: 'Available community volunteers accept pickup assignments, track status milestones, and upload proof of delivery.',
      icon: Truck
    },
    {
      title: 'Inspect, Confirm & Measure',
      desc: 'Donor handoff and NGO receipt inspections close the loop while real analytics measure meals saved from waste.',
      icon: CheckCircle2
    }
  ];

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-forest-50 via-white to-white border-b border-forest-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-forest-100 text-forest-900 text-xs font-bold tracking-wide uppercase">
              <Leaf className="w-3.5 h-3.5 text-forest-700" />
              Community Surplus Food Recovery Network
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-950 leading-[1.12]">
              Turn Edible Surplus into{' '}
              <span className="text-forest-800">Nourishing Meals</span>, Not Landfill Waste.
            </h1>

            <p className="text-lg text-slate-600 max-w-2xl leading-relaxed">
              FoodLoop connects kitchens, college canteens, hotels, and events with
              verified NGOs and local volunteers through real-time geospatial discovery,
              safety-aware matching, and accountable delivery tracking.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/discover"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-forest-800 text-white font-semibold text-sm hover:bg-forest-900 shadow-sm transition-colors"
              >
                <Compass className="w-4 h-4" />
                Explore Live Food Map
              </Link>
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-forest-300 text-forest-900 font-semibold text-sm hover:bg-forest-50 transition-colors"
              >
                {isAuthenticated ? 'Open My Dashboard' : 'Join as Donor, NGO or Volunteer'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-forest-700" />
                OpenStreetMap Geo-Discovery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-forest-700" />
                Admin-Verified Organizations
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-forest-700" />
                Explainable Smart Match Scoring
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-forest-200 shadow-card p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
                    Live Platform Snapshot
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    Real-Time Redistribution Impact
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest-100 text-forest-800 text-xs font-bold">
                  <span className="w-2 h-2 rounded-full bg-forest-600 animate-pulse" />
                  Live DB
                </span>
              </div>

              {error ? (
                <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                  {error}
                </p>
              ) : null}

              <div className="grid grid-cols-2 gap-3.5">
                {impactItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="rounded-2xl bg-forest-50/80 border border-forest-100 p-4"
                    >
                      <Icon className="w-5 h-5 text-forest-700 mb-2" />
                      <p className="text-2xl font-extrabold text-forest-950">
                        {loading ? '...' : item.value.toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-600 font-medium mt-0.5 leading-snug">
                        {item.label}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  <strong className="text-slate-900 block">
                    {loading ? '...' : stats?.activeDonations ?? 0} Active Surplus Batches
                  </strong>
                  <span>Available right now for verified NGOs</span>
                </div>
                <Link
                  to="/discover"
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-semibold hover:bg-forest-900"
                >
                  Browse Now
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
            End-to-End Workflow
          </p>
          <h2 className="text-3xl font-extrabold text-slate-950 mt-1">
            How FoodLoop Safely Moves Surplus Food
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            Every step enforces role verification, atomic quantity reservations, and
            transparent deadline tracking.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="rounded-2xl border border-forest-100 bg-white p-6 shadow-card relative"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-2xl bg-forest-100 text-forest-800 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-extrabold text-forest-700 bg-forest-50 px-2.5 py-1 rounded-full border border-forest-200">
                    Step {idx + 1}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Active Donations */}
      <section className="bg-forest-50/50 border-y border-forest-100 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
                Live Surplus Feed
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1">
                Featured Active Food Donations
              </h2>
            </div>
            <Link
              to="/discover"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-forest-800 hover:text-forest-950"
            >
              View All on Map
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading live donations..." />
          ) : featured.length === 0 ? (
            <EmptyState
              title="No active donations right now"
              description="Seed the demo database or log in as a verified Donor to publish surplus food."
              action={
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-forest-800 text-white text-sm font-semibold"
                >
                  Sign In to Demo Account
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featured.map((donation) => (
                <DonationCard key={donation._id} donation={donation} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Safety Notice & CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <SafetyBanner />

        <div className="rounded-3xl bg-forest-900 text-white p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Ready to Reduce Food Waste in Your City?
            </h2>
            <p className="text-forest-100/90 text-sm sm:text-base leading-relaxed">
              Sign in with our local demo accounts to explore all four role workflows, or
              register your organization in under a minute.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/login"
              className="px-5 py-3 rounded-xl bg-white text-forest-950 font-bold text-sm hover:bg-forest-50 transition-colors"
            >
              Try Demo Accounts
            </Link>
            <Link
              to="/register"
              className="px-5 py-3 rounded-xl bg-forest-700 text-white font-bold text-sm border border-forest-500 hover:bg-forest-600 transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
