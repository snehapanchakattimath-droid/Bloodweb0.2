import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Droplet, LayoutDashboard, LogOut, Menu, Siren, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ROLE_DASHBOARD_PATHS } from '../utils/constants';
import { NotificationBell } from './NotificationBell';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/find-blood', label: 'Find Blood' },
  { to: '/blood-banks', label: 'Blood Banks' },
  { to: '/become-donor', label: 'Become a Donor' },
  { to: '/about', label: 'About Us' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
];

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D62828] text-white shadow-sm">
            <Droplet className="h-5 w-5 fill-current" />
          </div>
          <div>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#14213D]">
              Blood<span className="text-[#D62828]">web</span>
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive ? 'text-[#D62828]' : 'text-slate-600 hover:text-[#14213D]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            to="/emergency-request"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-[#D62828] ring-1 ring-[#D62828]/20 transition hover:bg-[#D62828] hover:text-white"
          >
            <Siren className="h-4 w-4" /> Emergency Request
          </Link>

          {isAuthenticated ? (
            <>
              <NotificationBell
                onViewAll={() => navigate(`${ROLE_DASHBOARD_PATHS[user.role]}/notifications`)}
              />
              <Link
                to={ROLE_DASHBOARD_PATHS[user.role] || '/'}
                className="btn-navy py-2 px-4 text-xs"
              >
                <LayoutDashboard className="h-4 w-4" /> Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-outline py-2 px-3 text-xs"
                title="Log out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline py-2 px-4 text-xs">
                Login
              </Link>
              <Link to="/register" className="btn-primary py-2 px-4 text-xs">
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="rounded-lg p-2 text-[#14213D] hover:bg-slate-100 lg:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-red-50 text-[#D62828]' : 'text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Link
              to="/emergency-request"
              onClick={() => setMobileOpen(false)}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#D62828] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Siren className="h-4 w-4" /> Emergency Blood Request
            </Link>
            <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
              {isAuthenticated ? (
                <>
                  <Link
                    to={ROLE_DASHBOARD_PATHS[user.role] || '/'}
                    onClick={() => setMobileOpen(false)}
                    className="btn-navy flex-1 text-xs"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className="btn-outline text-xs"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-outline flex-1 text-xs"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary flex-1 text-xs"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
