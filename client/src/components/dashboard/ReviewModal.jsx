import { useState } from 'react';
import { Star, X } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function ReviewModal({
  open,
  donationId,
  deliveryId = null,
  requestId = null,
  revieweeId,
  revieweeName,
  onClose,
  onSuccess
}) {
  const toast = useToast();
  const [rating, setRating] = useState(5);
  const [foodQualityRating, setFoodQualityRating] = useState(5);
  const [timelinessRating, setTimelinessRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/reviews', {
        donationId,
        deliveryId,
        requestId,
        revieweeId,
        rating: Number(rating),
        foodQualityRating: Number(foodQualityRating),
        timelinessRating: Number(timelinessRating),
        comment
      });
      toast.success('Feedback submitted! Thank you for helping build trust.');
      setComment('');
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not submit review.');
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
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-lg font-bold text-slate-900">Leave Delivery Feedback</h3>
        <p className="text-xs text-slate-600 mt-1">
          Rate your experience with <strong>{revieweeName}</strong>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Overall Rating
            </label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className={`p-2 rounded-xl border ${
                    rating >= num
                      ? 'bg-amber-50 border-amber-300 text-amber-500'
                      : 'border-slate-200 text-slate-300'
                  }`}
                >
                  <Star className={`w-5 h-5 ${rating >= num ? 'fill-amber-400' : ''}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Handling / Quality (1-5)
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={foodQualityRating}
                onChange={(e) => setFoodQualityRating(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Timeliness (1-5)
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={timelinessRating}
                onChange={(e) => setTimelinessRating(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Comment
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share packaging, communication, or punctuality feedback..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-forest-800 text-white text-sm font-semibold hover:bg-forest-900 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Submit Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
