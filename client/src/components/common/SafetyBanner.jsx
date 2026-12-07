import { ShieldAlert } from 'lucide-react';
import { FOOD_SAFETY_NOTICE } from '../../constants/domain.js';

export default function SafetyBanner({ compact = false }) {
  return (
    <div
      className={`rounded-2xl border border-amber-200 bg-amber-50/80 text-amber-950 flex items-start gap-3 ${
        compact ? 'p-3.5 text-xs' : 'p-4 text-sm'
      }`}
    >
      <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold text-amber-900">Food Safety &amp; Inspection Notice</p>
        <p className="text-amber-800 mt-0.5 leading-relaxed">{FOOD_SAFETY_NOTICE}</p>
      </div>
    </div>
  );
}
