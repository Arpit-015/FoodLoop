import { useState } from 'react';
import { Save, Key, ShieldCheck } from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  DONOR_TYPE_LABELS,
  NGO_TYPE_LABELS,
  VEHICLE_TYPE_LABELS
} from '../constants/domain.js';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LocationPickerMap from '../components/maps/LocationPickerMap.jsx';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    street: user?.address?.street || '',
    city: user?.address?.city || '',
    state: user?.address?.state || '',
    postalCode: user?.address?.postalCode || '',
    lat: user?.location?.coordinates?.[1] ?? 12.9716,
    lng: user?.location?.coordinates?.[0] ?? 77.5946,
    donorOrg: user?.donorProfile?.organizationName || '',
    donorType: user?.donorProfile?.donorType || 'restaurant',
    fssaiOrLicenseNumber: user?.donorProfile?.fssaiOrLicenseNumber || '',
    operatingHours: user?.donorProfile?.operatingHours || '',
    ngoOrg: user?.ngoProfile?.organizationName || '',
    ngoType: user?.ngoProfile?.ngoType || 'ngo',
    registrationNumber: user?.ngoProfile?.registrationNumber || '',
    capacityMealsPerDay: user?.ngoProfile?.capacityMealsPerDay || 100,
    serviceRadiusKm:
      user?.ngoProfile?.serviceRadiusKm || user?.volunteerProfile?.serviceRadiusKm || 15,
    preferredFoodTypes: user?.ngoProfile?.preferredFoodTypes || ['veg', 'vegan'],
    vehicleType: user?.volunteerProfile?.vehicleType || 'two_wheeler',
    vehicleNumber: user?.volunteerProfile?.vehicleNumber || ''
  });

  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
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

      if (user.role === 'donor') {
        payload.donorProfile = {
          organizationName: form.donorOrg,
          donorType: form.donorType,
          fssaiOrLicenseNumber: form.fssaiOrLicenseNumber,
          operatingHours: form.operatingHours
        };
      } else if (user.role === 'ngo') {
        payload.ngoProfile = {
          organizationName: form.ngoOrg,
          ngoType: form.ngoType,
          registrationNumber: form.registrationNumber,
          capacityMealsPerDay: Number(form.capacityMealsPerDay),
          serviceRadiusKm: Number(form.serviceRadiusKm),
          preferredFoodTypes: form.preferredFoodTypes
        };
      } else if (user.role === 'volunteer') {
        payload.volunteerProfile = {
          vehicleType: form.vehicleType,
          vehicleNumber: form.vehicleNumber,
          serviceRadiusKm: Number(form.serviceRadiusKm)
        };
      }

      const { data } = await api.patch('/users/profile', payload);
      setUser(data.user);
      toast.success('Profile and coordinates updated.');
    } catch (err) {
      toast.error(err.friendlyMessage || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await api.patch('/auth/change-password', pwd);
      setPwd({ currentPassword: '', newPassword: '' });
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not change password.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
            Account Settings
          </p>
          <h1 className="text-2xl font-extrabold text-slate-950 mt-0.5">{user?.name}</h1>
          <p className="text-sm text-slate-600">
            {user?.email} · <span className="uppercase font-semibold">{user?.role}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-forest-700" />
          <StatusBadge status={user?.verificationStatus} />
        </div>
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 sm:p-8 space-y-6"
      >
        <h2 className="text-lg font-bold text-slate-900">Profile &amp; Organization Details</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          {user?.role === 'donor' ? (
            <>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={form.donorOrg}
                  onChange={(e) => setForm((p) => ({ ...p, donorOrg: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Donor Category
                </label>
                <select
                  value={form.donorType}
                  onChange={(e) => setForm((p) => ({ ...p, donorType: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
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
                  FSSAI / License Number
                </label>
                <input
                  type="text"
                  value={form.fssaiOrLicenseNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, fssaiOrLicenseNumber: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Operating Hours
                </label>
                <input
                  type="text"
                  value={form.operatingHours}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, operatingHours: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </>
          ) : null}

          {user?.role === 'ngo' ? (
            <>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  NGO Name
                </label>
                <input
                  type="text"
                  value={form.ngoOrg}
                  onChange={(e) => setForm((p) => ({ ...p, ngoOrg: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  NGO Type
                </label>
                <select
                  value={form.ngoType}
                  onChange={(e) => setForm((p) => ({ ...p, ngoType: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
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
                  Daily Capacity (meals)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.capacityMealsPerDay}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, capacityMealsPerDay: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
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
                  onChange={(e) =>
                    setForm((p) => ({ ...p, serviceRadiusKm: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </>
          ) : null}

          {user?.role === 'volunteer' ? (
            <>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Vehicle Type
                </label>
                <select
                  value={form.vehicleType}
                  onChange={(e) => setForm((p) => ({ ...p, vehicleType: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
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
                  Vehicle Number
                </label>
                <input
                  type="text"
                  value={form.vehicleNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, vehicleNumber: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </>
          ) : null}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Street</label>
            <input
              type="text"
              value={form.street}
              onChange={(e) => setForm((p) => ({ ...p, street: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">City</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <LocationPickerMap
          lat={form.lat}
          lng={form.lng}
          onChange={({ lat, lng }) => setForm((p) => ({ ...p, lat, lng }))}
          heightClass="h-56"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-forest-800 text-white font-semibold text-sm hover:bg-forest-900 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      <form
        onSubmit={handlePasswordChange}
        className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 sm:p-8 space-y-4"
      >
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Key className="w-5 h-5 text-forest-700" />
          Update Password
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="password"
            required
            value={pwd.currentPassword}
            onChange={(e) => setPwd((p) => ({ ...p, currentPassword: e.target.value }))}
            placeholder="Current password"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={pwd.newPassword}
            onChange={(e) => setPwd((p) => ({ ...p, newPassword: e.target.value }))}
            placeholder="New password (8+ chars with number)"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={savingPwd}
          className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 disabled:opacity-60"
        >
          {savingPwd ? 'Updating...' : 'Change Password'}
        </button>
      </form>
    </div>
  );
}
