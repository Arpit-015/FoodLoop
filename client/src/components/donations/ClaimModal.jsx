import { useState } from 'react';
import { X, Truck, Users } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import SafetyBanner from '../common/SafetyBanner.jsx';

export default function ClaimModal({ open, donation, onClose, onSuccess }) {
  const toast = useToast();
  const [requestedQuantity, setRequestedQuantity] = useState(
    donation?.remainingQuantity || 1
  );
  const [beneficiaryCount, setBeneficiaryCount] = useState(
    donation?.estimatedMeals || 20
  );
  const [needsVolunteerDelivery, setNeedsVolunteerDelivery] = useState(true);
  const [purposeNote, setPurposeNote] = useState('');
  const [safetyAck, setSafetyAck] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!open || !donation) return null;

  const maxQty = donation.remainingQuantity;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!safetyAck) {
      toast.error('Please acknowledge the handoff food safety inspection requirement.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/requests', {
        donationId: donation._id,
        requestedQuantity: Number(requestedQuantity),
        beneficiaryCount: Number(beneficiaryCount),
        needsVolunteerDelivery,
        purposeNote
      });
      toast.success('Food request submitted to the donor!');
      onSuccess?.(data.request);
      onClose();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700"
          aria-label="Close claim dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-xl font-bold text-slate-900">Request Surplus Food</h3>
        <p className="text-sm text-slate-600 mt-1">
          {donation.foodName} — <strong>{maxQty}</strong> {donation.unit} available
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Quantity to Request ({donation.unit}) — max {maxQty}
            </label>
            <input
              type="number"
              min={1}
              max={maxQty}
              required
              value={requestedQuantity}
              onChange={(e) => setRequestedQuantity(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-forest-700" />
                Estimated Beneficiaries Served
              </span>
            </label>
            <input
              type="number"
              min={1}
              required
              value={beneficiaryCount}
              onChange={(e) => setBeneficiaryCount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-forest-200 bg-forest-50/70 cursor-pointer">
            <input
              type="checkbox"
              checked={needsVolunteerDelivery}
              onChange={(e) => setNeedsVolunteerDelivery(e.target.checked)}
              className="mt-1 rounded text-forest-700 focus:ring-forest-700"
            />
            <div className="text-sm">
              <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-forest-700" />
                Request Volunteer Delivery
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Uncheck if your NGO team will pick up directly from the donor.
              </p>
            </div>
          </label>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Distribution Plan / Note for Donor
            </label>
            <textarea
              rows={2}
              value={purposeNote}
              onChange={(e) => setPurposeNote(e.target.value)}
              placeholder="E.g., Evening meal service for shelter residents."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
            />
          </div>

          <SafetyBanner compact />

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={safetyAck}
              onChange={(e) => setSafetyAck(e.target.checked)}
              className="mt-0.5 rounded text-forest-700"
            />
            <span>
              I confirm our organization will inspect food temperature, packaging, and allergens
              upon pickup/delivery before distribution.
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-forest-800 text-white text-sm font-semibold hover:bg-forest-900 disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Claim Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
