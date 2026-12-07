import { Leaf } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Leaf,
  title = 'Nothing here yet',
  description = 'Try adjusting your filters or check back shortly.',
  action = null
}) {
  return (
    <div className="bg-forest-50/70 border border-forest-100 rounded-2xl p-10 text-center max-w-xl mx-auto">
      <div className="w-12 h-12 rounded-2xl bg-forest-100 text-forest-800 flex items-center justify-center mx-auto mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
