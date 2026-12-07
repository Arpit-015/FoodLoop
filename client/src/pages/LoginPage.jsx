import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Leaf, LogIn, KeyRound, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { LOCAL_DEMO_ACCOUNTS } from '../constants/domain.js';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const user = await login({ email, password });
      toast.success(`Welcome back, ${user.name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg = err.friendlyMessage || 'Invalid credentials.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemoAccount = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="min-h-[82vh] bg-forest-50/40 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-forest-100 shadow-card p-8">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="w-10 h-10 rounded-xl bg-forest-800 text-white flex items-center justify-center">
              <Leaf className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-950">Sign in to FoodLoop</h1>
              <p className="text-xs text-slate-500">
                Access your Donor, NGO, Volunteer, or Admin workspace
              </p>
            </div>
          </div>

          {error ? (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 font-medium">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organization.org"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 pl-4 pr-11 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-forest-800 text-white font-semibold text-sm hover:bg-forest-900 disabled:opacity-60 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to FoodLoop?{' '}
            <Link to="/register" className="font-bold text-forest-800 hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        {/* Local Demo Quick-Fill Panel */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-forest-200 shadow-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-forest-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Local-Only Demo Accounts
              </h2>
              <p className="text-xs text-slate-500">
                Click any seeded role to auto-fill credentials
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {LOCAL_DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => applyDemoAccount(acc)}
                className="w-full text-left p-3.5 rounded-2xl border border-forest-100 bg-forest-50/70 hover:bg-forest-100/80 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-forest-900">
                    {acc.role}
                  </span>
                  <span className="text-[11px] font-semibold text-forest-700">
                    Click to Fill
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">{acc.org}</p>
                <p className="text-xs font-mono text-slate-600 mt-0.5">
                  {acc.email} · {acc.password}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
