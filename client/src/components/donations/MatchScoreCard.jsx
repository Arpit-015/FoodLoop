import { Sparkles, CheckCircle2 } from 'lucide-react';

function ScoreBar({ label, value }) {
  return (
    <div>
      <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
        <span>{label}</span>
        <span className="font-bold text-forest-900">{value}/100</span>
      </div>
      <div className="h-2 rounded-full bg-forest-100 overflow-hidden">
        <div
          className="h-full rounded-full bg-forest-700 transition-all"
          style={{ width: `${Math.min(100, Math.max(0, value || 0))}%` }}
        />
      </div>
    </div>
  );
}

export default function MatchScoreCard({ matchScore }) {
  if (!matchScore) return null;

  return (
    <div className="rounded-2xl border border-forest-200 bg-forest-50/70 p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-forest-800 text-white flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Smart Match Compatibility</h3>
            <p className="text-xs text-slate-600">
              Weighted normalized score with safety gate checks
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-2xl font-extrabold text-forest-800">
            {matchScore.totalScore}
          </span>
          <span className="text-xs font-semibold text-slate-500">/100</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ScoreBar label="Distance Proximity (35%)" value={matchScore.distanceScore} />
        <ScoreBar label="Quantity Fit (25%)" value={matchScore.quantityScore} />
        <ScoreBar label="Deadline Suitability (25%)" value={matchScore.deadlineScore} />
        <ScoreBar label="Dietary Preference (15%)" value={matchScore.preferenceScore} />
      </div>

      <div className="bg-white rounded-xl border border-forest-100 p-3 flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
        <CheckCircle2 className="w-4 h-4 text-forest-700 shrink-0 mt-0.5" />
        <p>{matchScore.explanation}</p>
      </div>
    </div>
  );
}
