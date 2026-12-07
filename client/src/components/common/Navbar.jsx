import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Leaf,
  Menu,
  X,
  Bell,
  LayoutDashboard,
  LogOut,
  UserCircle,
  Compass
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Navbar() {
  const { user, isAuthenticated, unreadNotifications, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-semibold px-3 py-2 rounded-xl transition-colors ${
      isActive
        ? 'bg-forest-100 text-forest-900'
        : 'text-slate-600 hover:text-forest-900 hover:bg-forest-50'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-forest-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-forest-800 text-white flex items-center justify-center shadow-xs group-hover:bg-forest-900 transition-colors">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-forest-950">
              FoodLoop
            </span>
            <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold uppercase tracking-wider text-forest-700 bg-forest-50 border border-forest-200 px-2 py-0.5 rounded-full">
              Zero Waste
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/discover" className={navLinkClass}>
            <span className="inline-flex items-center gap-1.5">
              <Compass className="w-4 h-4" />
              Discover Food
            </span>
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </span>
              </NavLink>
              <NavLink to="/profile" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <UserCircle className="w-4 h-4" />
                  Profile
                </span>
              </NavLink>
            </>
          ) : null}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard"
                className="relative p-2 rounded-xl text-slate-600 hover:bg-forest-50 hover:text-forest-900 transition-colors"
                aria-label="View notifications in dashboard"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 ? (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-forest-700 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </span>
                ) : null}
              </Link>

              <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
                <div className="text-right leading-tight">
                  <p className="text-sm font-semibold text-slate-900 max-w-[140px] truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-700">
                    {user.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </div>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-forest-900 hover:bg-forest-50 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-forest-800 text-white hover:bg-forest-900 shadow-xs transition-colors"
              >
                Join FoodLoop
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-xl text-slate-700 hover:bg-forest-50"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="md:hidden border-t border-forest-100 bg-white px-4 py-4 space-y-2">
          <NavLink
            to="/"
            end
            onClick={() => setMobileOpen(false)}
            className={navLinkClass}
          >
            Home
          </NavLink>
          <NavLink
            to="/discover"
            onClick={() => setMobileOpen(false)}
            className={navLinkClass}
          >
            Discover Food
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink
                to="/dashboard"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                Dashboard ({unreadNotifications} unread)
              </NavLink>
              <NavLink
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                Profile &amp; Settings
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-rose-700 hover:bg-rose-50"
              >
                Logout ({user.name})
              </button>
            </>
          ) : (
            <div className="pt-2 flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center px-4 py-2 rounded-xl border border-forest-200 text-sm font-semibold text-forest-900"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center px-4 py-2 rounded-xl bg-forest-800 text-sm font-semibold text-white"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      ) : null}
    </header>
  );
}
