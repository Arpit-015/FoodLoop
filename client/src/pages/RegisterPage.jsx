import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Building2, Truck, Utensils } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  DONOR_TYPE_LABELS,
  NGO_TYPE_LABELS,
  VEHICLE_TYPE_LABELS
} from '../constants/domain.js';
import LocationPickerMap from '../components/maps/LocationPickerMap.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState('donor');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    street: '',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '',
    lat: 12.9716,
    lng: 77.5946,
    organizationName: '',
    donorType: 'restaurant',
    fssaiOrLicenseNumber: '',
    operatingHours: '',
    ngoType: 'ngo',
    registrationNumber: '',
    capacityMealsPerDay: 120,
    preferredFoodTypes: ['veg', 'vegan'],
    serviceRadiusKm: 15,
    vehicleType: 'two_wheeler',
    vehicleNumber: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const togglePref = (type) => {
    setForm((prev) => {
      const exists = prev.preferredFoodTypes.includes(type);
      const next = exists
        ? prev.preferredFoodTypes.filter((t) => t !== type)
        : [...prev.preferredFoodTypes, type];
      return { ...prev, preferredFoodTypes: next.length > 0 ? next : ['veg'] };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const payload = {
      name: form.name,
      email: form.email,
      password: form.password,
      role,
      phone: form.phone,
      address: {
        street: form.street,
        city: form.city,
        state: form.state,
        postalCode: form.postalCode,
        country: 'India'
      },
      location: {
        type: 'Point',
        coordinates: [Number(form.lng), Number(form.lat)]
      }
    };

    if (role === 'donor') {
      payload.donorProfile = {
        organizationName: form.organizationName || form.name,
        donorType: form.donorType,
        fssaiOrLicenseNumber: form.fssaiOrLicenseNumber,
        operatingHours: form.operatingHours
      };
    } else if (role === 'ngo') {
      payload.ngoProfile = {
        organizationName: form.organizationName || form.name,
        ngoType: form.ngoType,
        registrationNumber: form.registrationNumber,
        capacityMealsPerDay: Number(form.capacityMealsPerDay) || 100,
        preferredFoodTypes: form.preferredFoodTypes,
        serviceRadiusKm: Number(form.serviceRadiusKm) || 15,
        contactPerson: form.name
      };
    } else if (role === 'volunteer') {
      payload.volunteerProfile = {
        vehicleType: form.vehicleType,
        vehicleNumber: form.vehicleNumber,
        serviceRadiusKm: Number(form.serviceRadiusKm) || 15
      };
    }

    try {
      const user = await register(payload);
      toast.success(
        user.verificationStatus === 'pending'
          ? 'Registered! An admin will verify your organization shortly.'
          : 'Welcome to FoodLoop! Your volunteer account is ready.'
      );
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err.friendlyMessage || 'Registration failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const roleCards = [
    {
      id: 'donor',
      title: 'Food Donor',
      desc: 'Restaurant, hotel, canteen, hostel, or event',
      icon: Utensils
    },
    {
      id: 'ngo',
      title: 'NGO / Receiver',
      desc: 'Shelter, food bank, orphanage, or kitchen',
      icon: Building2
    },
    {
      id: 'volunteer',
      title: 'Volunteer Rider',
      desc: 'Pick up and deliver surplus food locally',
      icon: Truck
    }
  ];

  return (
    <div className="min-h-screen bg-forest-50/40 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-forest-100 shadow-card p-6 sm:p-10">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950">
            Create Your FoodLoop Account
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Select your role to customize your dashboard and local matching settings.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-7">
          {roleCards.map((item) => {
            const Icon = item.icon;
            const active = role === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRole(item.id)}
                className={`text-left p-4 rounded-2xl border-2 transition-all ${
                  active
                    ? 'border-forest-700 bg-forest-50 shadow-xs'
                    : 'border-slate-200 hover:border-forest-300'
                }`}
              >
                <Icon
                  className={`w-5 h-5 mb-2 ${
                    active ? 'text-forest-800' : 'text-slate-500'
                  }`}
                />
                <p className="font-bold text-sm text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
              </button>
            );
          })}
        </div>

        {error ? (
          <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Contact Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Full name"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                minLength={7}
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="+91 9876543210"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="name@example.org"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Password * (8+ chars, letters &amp; numbers)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                placeholder="Create a strong password"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Role-Specific Fields */}
          {role === 'donor' ? (
            <div className="p-5 rounded-2xl bg-forest-50/60 border border-forest-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Organization / Kitchen Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.organizationName}
                  onChange={(e) => updateField('organizationName', e.target.value)}
                  placeholder="E.g., Green Campus Canteen"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Donor Type
                </label>
                <select
                  value={form.donorType}
                  onChange={(e) => updateField('donorType', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  {Object.entries(DONOR_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  FSSAI / License ID (Optional)
                </label>
                <input
                  type="text"
                  value={form.fssaiOrLicenseNumber}
                  onChange={(e) => updateField('fssaiOrLicenseNumber', e.target.value)}
                  placeholder="FSSAI-..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Operating Hours
                </label>
                <input
                  type="text"
                  value={form.operatingHours}
                  onChange={(e) => updateField('operatingHours', e.target.value)}
                  placeholder="09:00 - 22:00"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          ) : null}

          {role === 'ngo' ? (
            <div className="p-5 rounded-2xl bg-forest-50/60 border border-forest-100 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    NGO / Receiver Organization Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.organizationName}
                    onChange={(e) => updateField('organizationName', e.target.value)}
                    placeholder="E.g., Hope Meals Foundation"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Organization Type
                  </label>
                  <select
                    value={form.ngoType}
                    onChange={(e) => updateField('ngoType', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    {Object.entries(NGO_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Daily Meal Capacity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.capacityMealsPerDay}
                    onChange={(e) => updateField('capacityMealsPerDay', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Service Radius (km)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={form.serviceRadiusKm}
                    onChange={(e) => updateField('serviceRadiusKm', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-700 mb-2">
                  Preferred Food Types (used for Smart Match scoring)
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'veg', label: 'Vegetarian' },
                    { id: 'vegan', label: 'Vegan' },
                    { id: 'non_veg', label: 'Non-Vegetarian' }
                  ].map((opt) => {
                    const selected = form.preferredFoodTypes.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => togglePref(opt.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border ${
                          selected
                            ? 'bg-forest-800 text-white border-forest-800'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {role === 'volunteer' ? (
            <div className="p-5 rounded-2xl bg-forest-50/60 border border-forest-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Vehicle Type
                </label>
                <select
                  value={form.vehicleType}
                  onChange={(e) => updateField('vehicleType', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  {Object.entries(VEHICLE_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Vehicle Plate (Optional)
                </label>
                <input
                  type="text"
                  value={form.vehicleNumber}
                  onChange={(e) => updateField('vehicleNumber', e.target.value)}
                  placeholder="KA-01-..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Service Radius (km)
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={form.serviceRadiusKm}
                  onChange={(e) => updateField('serviceRadiusKm', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          ) : null}

          {/* Address & Map */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900">Location &amp; Address</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  value={form.street}
                  onChange={(e) => updateField('street', e.target.value)}
                  placeholder="Street / Building"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <LocationPickerMap
              lat={form.lat}
              lng={form.lng}
              onChange={({ lat, lng }) =>
                setForm((prev) => ({ ...prev, lat, lng }))
              }
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-forest-800 text-white font-bold text-sm hover:bg-forest-900 disabled:opacity-60 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Creating Account...' : 'Register Account'}
          </button>

          <p className="text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-forest-800 hover:underline">
              Sign in here
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
