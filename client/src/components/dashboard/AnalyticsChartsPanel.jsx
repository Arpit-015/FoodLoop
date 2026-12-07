import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { CATEGORY_LABELS } from '../../constants/domain.js';

const CHART_COLORS = [
  '#166534',
  '#16a34a',
  '#0d9488',
  '#d97706',
  '#0284c7',
  '#64748b',
  '#7c3aed'
];

export default function AnalyticsChartsPanel({ analytics }) {
  if (!analytics) return null;

  const categoryData = (analytics.categoryBreakdown || []).map((item) => ({
    name: CATEGORY_LABELS[item.category] || item.category,
    count: item.count,
    meals: item.totalMeals
  }));

  const statusData = (analytics.statusBreakdown || []).map((item) => ({
    name: item.status.replace(/_/g, ' '),
    value: item.count
  }));

  const trendData = analytics.dailyTrend || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 14-day Redistribution Trend */}
      <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6 lg:col-span-2">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-900">
            14-Day Surplus Listings &amp; Estimated Meals Trend
          </h3>
          <p className="text-xs text-slate-500">
            Daily activity aggregated from database donation records
          </p>
        </div>

        {trendData.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            Not enough trend activity in the last 14 days yet.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mealsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#166534" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#166534" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="meals"
                  name="Estimated Meals"
                  stroke="#166534"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#mealsFill)"
                />
                <Area
                  type="monotone"
                  dataKey="donations"
                  name="Listings"
                  stroke="#0284c7"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Category Breakdown */}
      <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6">
        <h3 className="text-base font-bold text-slate-900 mb-1">
          Donations by Food Category
        </h3>
        <p className="text-xs text-slate-500 mb-4">Distribution across surplus categories</p>

        {categoryData.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No category data yet.</p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 8, right: 12, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Listings" fill="#15803d" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Status Breakdown */}
      <div className="bg-white rounded-3xl border border-forest-100 shadow-card p-6">
        <h3 className="text-base font-bold text-slate-900 mb-1">
          Lifecycle Status Breakdown
        </h3>
        <p className="text-xs text-slate-500 mb-4">Current distribution across workflow states</p>

        {statusData.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No status records yet.</p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {statusData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
