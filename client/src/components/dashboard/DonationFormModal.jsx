import { useEffect, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  CATEGORY_LABELS,
  FOOD_TYPE_LABELS,
  STORAGE_CONDITION_LABELS
} from '../../constants/domain.js';
import SafetyBanner from '../common/SafetyBanner.jsx';
import LocationPickerMap from '../maps/LocationPickerMap.jsx';

function toLocalDateTimeInput(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const ALLERGEN_OPTIONS = ['dairy', 'nuts', 'peanuts', 'gluten', 'soy', 'eggs', 'shellfish', 'sesame'];

export default function DonationFormModal({
  open,
  editingDonation = null,
  onClose,
  onSuccess
}) {
  const { user } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    foodName: '',
    description: '',
    category: 'cooked_meals',
    foodType: 'veg',
    quantity: 30,
    unit: 'meals',
    estimatedMeals: 30,
    preparationTime: toLocalDateTimeInput(Date.now() - 3600 * 1000),
    consumeBefore: toLocalDateTimeInput(Date.now() + 5 * 3600 * 1000),
    storageCondition: 'hot_above_60c',
    packagingType: 'Food-grade sealed containers',
    allergens: [],
    street: user?.address?.street || '',
    city: user?.address?.city || 'Bengaluru',
    postalCode: user?.address?.postalCode || '',
    instructions: '',
    lat: user?.location?.coordinates?.[1] ?? 12.9716,
    lng: user?.location?.coordinates?.[0] ?? 77.5946,
    donorConfirmed: false
  });

  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingDonation) {
      setForm({
        foodName: editingDonation.foodName || '',
        description: editingDonation.description || '',
        category: editingDonation.category || 'cooked_meals',
        foodType: editingDonation.foodType || 'veg',
        quantity: editingDonation.quantity || 10,
        unit: editingDonation.unit || 'meals',
        estimatedMeals: editingDonation.estimatedMeals || 10,
        preparationTime: toLocalDateTimeInput(editingDonation.preparationTime),
        consumeBefore: toLocalDateTimeInput(editingDonation.consumeBefore),
        storageCondition: editingDonation.storageCondition || 'hot_above_60c',
        packagingType: editingDonation.packagingType || 'Food-grade sealed containers',
        allergens: (editingDonation.allergens || []).filter((a) => a !== 'none'),
        street: editingDonation.pickupAddress?.street || '',
        city: editingDonation.pickupAddress?.city || 'Bengaluru',
        postalCode: editingDonation.pickupAddress?.postalCode || '',
        instructions: editingDonation.pickupAddress?.instructions || '',
        lat: editingDonation.location?.coordinates?.[1] ?? 12.9716,
        lng: editingDonation.location?.coordinates?.[0] ?? 77.5946,
        donorConfirmed: true
      });
    } else {
      setForm({
        foodName: '',
        description: '',
        category: 'cooked_meals',
        foodType: 'veg',
        quantity: 30,
        unit: 'meals',
        estimatedMeals: 30,
        preparationTime: toLocalDateTimeInput(Date.now() - 3600 * 1000),
        consumeBefore: toLocalDateTimeInput(Date.now() + 5 * 3600 * 1000),
        storageCondition: 'hot_above_60c',
        packagingType: 'Food-grade sealed containers',
        allergens: [],
        street: user?.address?.street || '',
        city: user?.address?.city || 'Bengaluru',
        postalCode: user?.address?.postalCode || '',
        instructions: '',
        lat: user?.location?.coordinates?.[1] ?? 12.9716,
        lng: user?.location?.coordinates?.[0] ?? 77.5946,
        donorConfirmed: false
      });
    }
    setFiles([]);
    setPreviews([]);
  }, [editingDonation, open, user]);

  useEffect(() => {
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  if (!open) return null;

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []).slice(0, 4);
    previews.forEach((url) => URL.revokeObjectURL(url));
    setFiles(selected);
    setPreviews(selected.map((f) => URL.createObjectURL(f)));
  };

  const toggleAllergen = (item) => {
    setForm((prev) => {
      const exists = prev.allergens.includes(item);
      return {
        ...prev,
        allergens: exists
          ? prev.allergens.filter((a) => a !== item)
          : [...prev.allergens, item]
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.donorConfirmed) {
      toast.error('Please confirm the food preparation & storage declaration.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('foodName', form.foodName);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('foodType', form.foodType);
      fd.append('quantity', String(form.quantity));
      fd.append('unit', form.unit);
      fd.append('estimatedMeals', String(form.estimatedMeals));
      fd.append('preparationTime', new Date(form.preparationTime).toISOString());
      fd.append('consumeBefore', new Date(form.consumeBefore).toISOString());
      fd.append('storageCondition', form.storageCondition);
      fd.append('packagingType', form.packagingType);
      fd.append(
        'allergens',
        JSON.stringify(form.allergens.length > 0 ? form.allergens : ['none'])
      );
      fd.append('donorConfirmed', 'true');
      fd.append(
        'pickupAddress',
        JSON.stringify({
          street: form.street,
          city: form.city,
          postalCode: form.postalCode,
          instructions: form.instructions
        })
      );
      fd.append(
        'location',
        JSON.stringify({
          type: 'Point',
          coordinates: [Number(form.lng), Number(form.lat)]
        })
      );
      files.forEach((file) => fd.append('images', file));

      if (editingDonation) {
        await api.patch(`/donations/${editingDonation._id}`, fd);
        toast.success('Donation updated successfully.');
      } else {
        await api.post('/donations', fd);
        toast.success('Surplus food donation published!');
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not save donation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 max-w-3xl w-full p-6 sm:p-8 relative max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-700"
          aria-label="Close donation form"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-2xl font-extrabold text-slate-950">
          {editingDonation ? 'Edit Surplus Listing' : 'Publish Surplus Food Donation'}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Provide accurate preparation, storage, allergen, and pickup details.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Food Name / Batch Title *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={form.foodName}
                onChange={(e) => setForm((p) => ({ ...p, foodName: e.target.value }))}
                placeholder="E.g., Vegetable Biryani & Raita Trays"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Include freshness details, container notes, etc."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Dietary Type
              </label>
              <select
                value={form.foodType}
                onChange={(e) => setForm((p) => ({ ...p, foodType: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                {Object.entries(FOOD_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Quantity *
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.quantity}
                onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Unit
              </label>
              <select
                value={form.unit}
                onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="meals">Meals</option>
                <option value="kg">Kilograms (kg)</option>
                <option value="packets">Packets</option>
                <option value="boxes">Boxes</option>
                <option value="trays">Trays</option>
                <option value="liters">Liters</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Estimated Meals *
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.estimatedMeals}
                onChange={(e) =>
                  setForm((p) => ({ ...p, estimatedMeals: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Storage Condition *
              </label>
              <select
                value={form.storageCondition}
                onChange={(e) =>
                  setForm((p) => ({ ...p, storageCondition: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                {Object.entries(STORAGE_CONDITION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Preparation Time *
              </label>
              <input
                type="datetime-local"
                required
                value={form.preparationTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, preparationTime: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Consume Before Deadline *
              </label>
              <input
                type="datetime-local"
                required
                value={form.consumeBefore}
                onChange={(e) =>
                  setForm((p) => ({ ...p, consumeBefore: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-700 mb-2">
              Allergens Present (leave unchecked if none)
            </span>
            <div className="flex flex-wrap gap-2">
              {ALLERGEN_OPTIONS.map((item) => {
                const active = form.allergens.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleAllergen(item)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold capitalize border ${
                      active
                        ? 'bg-amber-100 border-amber-400 text-amber-900'
                        : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Image Upload & Preview */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700">
              Food Photos (JPEG/PNG/WEBP, up to 4 images)
            </label>
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-forest-200 bg-forest-50/50 rounded-2xl p-4 cursor-pointer hover:bg-forest-50">
              <ImagePlus className="w-5 h-5 text-forest-700" />
              <span className="text-sm font-semibold text-forest-900">
                Choose Food Images for Preview
              </span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {previews.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {previews.map((src, idx) => (
                  <img
                    key={src}
                    src={src}
                    alt={`Food preview ${idx + 1}`}
                    className="h-24 w-full object-cover rounded-xl border border-slate-200"
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* Address & Coordinates */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={form.street}
                onChange={(e) => setForm((p) => ({ ...p, street: e.target.value }))}
                placeholder="Pickup street address *"
                className="sm:col-span-2 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="City *"
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <input
              type="text"
              value={form.instructions}
              onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))}
              placeholder="Pickup instructions (e.g., Gate 2 kitchen manager)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />

            <LocationPickerMap
              lat={form.lat}
              lng={form.lng}
              onChange={({ lat, lng }) => setForm((p) => ({ ...p, lat, lng }))}
              heightClass="h-48"
            />
          </div>

          <SafetyBanner compact />

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.donorConfirmed}
              onChange={(e) =>
                setForm((p) => ({ ...p, donorConfirmed: e.target.checked }))
              }
              className="mt-0.5 rounded text-forest-700"
            />
            <span>
              I declare that the preparation time, storage condition, allergens, and
              consume-before deadline above are accurate and the food was stored safely.
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-forest-800 text-white text-sm font-bold hover:bg-forest-900 disabled:opacity-60"
            >
              {submitting
                ? 'Saving...'
                : editingDonation
                  ? 'Save Updates'
                  : 'Publish Food Donation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
