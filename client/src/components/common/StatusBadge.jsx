import { STATUS_BADGE_STYLES } from '../../constants/domain.js';

export default function StatusBadge({ status, className = '' }) {
  if (!status) return null;
  const style =
    STATUS_BADGE_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = status.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize border ${style} ${className}`}
    >
      {label}
    </span>
  );
}
