import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading...', fullScreen = false }) {
  const wrapperClass = fullScreen
    ? 'min-h-[60vh] flex flex-col items-center justify-center gap-3 text-forest-800'
    : 'py-12 flex flex-col items-center justify-center gap-3 text-forest-800';

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <Loader2 className="w-8 h-8 animate-spin text-forest-700" />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}
