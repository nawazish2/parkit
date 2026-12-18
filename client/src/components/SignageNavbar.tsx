import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface Props {
  variant?: 'concrete' | 'asphalt';
  liveBaysLabel?: string;
}

const SignageNavbar: React.FC<Props> = ({ variant = 'concrete', liveBaysLabel }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const isDark = variant === 'asphalt';
  const defaultPlate =
    user?.savedVehicles?.find((v) => v.isDefault)?.plate || user?.savedVehicles?.[0]?.plate;

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  const navItems: Array<{ to: string; label: string }> = [
    { to: '/search', label: 'Live Map' },
    ...(isAuthenticated && user?.role === 'driver'
      ? [
          { to: '/bookings', label: 'Passes' },
          { to: '/profile', label: 'Vehicles' },
        ]
      : []),
    ...(isAuthenticated && (user?.role === 'owner' || user?.role === 'admin')
      ? [{ to: '/owner', label: 'Owner Terminal' }]
      : []),
    ...(isAuthenticated && user?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin' }]
      : []),
  ];

  const isActive = (path: string) =>
    location.pathname === path || (path !== '/' && location.pathname.startsWith(path));

  return (
    <>
      <div className="sticky top-4 z-40 px-4 md:px-8 pointer-events-none">
        <header
          className={`pointer-events-auto max-w-[1280px] mx-auto h-[60px] px-2.5 pl-4 rounded-full backdrop-blur-2xl flex items-center justify-between spring-transition ${
            isDark
              ? 'bg-[#0A0B0D]/82 text-[#FAF9F6] ring-1 ring-white/[0.1] shadow-[0_18px_50px_-16px_rgba(0,0,0,0.55)]'
              : 'bg-[#FAF9F6]/82 text-[#0A0B0D] ring-1 ring-[#0A0B0D]/[0.08] shadow-[0_18px_45px_-18px_rgba(10,11,13,0.16)]'
          }`}
        >
          <div className="flex items-center gap-7">
            <Link to="/" className="flex items-center gap-2.5 group">
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-[15px] leading-none spring-transition group-hover:scale-105 ${
                  isDark ? 'bg-[#E5A910] text-[#0A0B0D]' : 'bg-[#0A0B0D] text-[#FAF9F6]'
                }`}
              >
                P
              </span>
              <span className="font-bold text-[15px] tracking-[-0.03em]">
                ParkIt
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium spring-transition ${
                      active
                        ? isDark
                          ? 'bg-white/[0.12] text-white'
                          : 'bg-[#0A0B0D]/[0.06] text-[#0A0B0D] font-semibold'
                        : isDark
                        ? 'text-[#A1A6B2] hover:text-white hover:bg-white/[0.06]'
                        : 'text-[#555861] hover:text-[#0A0B0D] hover:bg-[#0A0B0D]/[0.04]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {liveBaysLabel && (
              <div
                className={`hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-full font-mono-tech text-[10px] font-medium tracking-[0.04em] ${
                  isDark
                    ? 'bg-white/[0.06] text-[#D0D4DC] ring-1 ring-white/[0.08]'
                    : 'bg-white text-[#555861] ring-1 ring-[#0A0B0D]/[0.07]'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#0D9468]" />
                {liveBaysLabel}
              </div>
            )}

            {isAuthenticated && user ? (
              <div className="hidden md:flex items-center gap-2">
                {defaultPlate && (
                  <Link
                    to="/profile"
                    className={`px-3 py-1.5 rounded-full font-mono-tech text-[11px] font-semibold spring-transition ${
                      isDark
                        ? 'bg-white/[0.08] text-[#E5A910] ring-1 ring-white/10 hover:bg-white/[0.12]'
                        : 'bg-[#0A0B0D] text-[#FAF9F6] hover:bg-[#1E2128]'
                    }`}
                  >
                    {defaultPlate}
                  </Link>
                )}
                <span
                  className={`text-xs font-medium px-1.5 ${
                    isDark ? 'text-[#D0D4DC]' : 'text-[#555861]'
                  }`}
                >
                  {user.name}
                </span>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className={`w-9 h-9 rounded-full flex items-center justify-center spring-transition cursor-pointer ${
                    isDark
                      ? 'bg-white/[0.06] text-[#A1A6B2] hover:text-white hover:bg-white/[0.12]'
                      : 'bg-[#0A0B0D]/[0.05] text-[#555861] hover:text-[#0A0B0D] hover:bg-[#0A0B0D]/[0.1]'
                  }`}
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/login"
                  className={`px-4 py-2 rounded-full text-[13px] font-medium spring-transition ${
                    isDark
                      ? 'text-[#D0D4DC] hover:text-white hover:bg-white/[0.06]'
                      : 'text-[#555861] hover:text-[#0A0B0D] hover:bg-[#0A0B0D]/[0.04]'
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  to="/search"
                  className={`group inline-flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 rounded-full text-[13px] font-semibold spring-transition active:scale-[0.98] ${
                    isDark
                      ? 'bg-[#FAF9F6] text-[#0A0B0D] hover:bg-white'
                      : 'bg-[#0A0B0D] text-[#FAF9F6] hover:bg-[#1A1C22]'
                  }`}
                >
                  <span>Book a bay</span>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:scale-105 ${
                      isDark ? 'bg-[#0A0B0D]/10 text-[#0A0B0D]' : 'bg-white/15 text-[#FAF9F6]'
                    }`}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </span>
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className={`md:hidden relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer spring-transition ${
                isDark ? 'bg-white/[0.08] text-white' : 'bg-[#0A0B0D]/[0.06] text-[#0A0B0D]'
              }`}
            >
              <span
                className={`absolute w-4 h-[1.5px] bg-current spring-transition ${
                  menuOpen ? 'rotate-45 translate-y-0' : '-translate-y-[3.5px]'
                }`}
              />
              <span
                className={`absolute w-4 h-[1.5px] bg-current spring-transition ${
                  menuOpen ? '-rotate-45 translate-y-0' : 'translate-y-[3.5px]'
                }`}
              />
            </button>
          </div>
        </header>
      </div>

      <div
        className={`fixed inset-0 z-30 md:hidden backdrop-blur-3xl bg-[#0A0B0D]/92 text-[#FAF9F6] flex flex-col justify-center px-8 spring-transition ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex flex-col gap-5 max-w-sm">
          <div className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#828690]">
            Navigation
          </div>
          {navItems.map((item, idx) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              style={{ transitionDelay: menuOpen ? `${80 + idx * 55}ms` : '0ms' }}
              className={`font-editorial text-4xl italic spring-transition ${
                menuOpen ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <div
            style={{ transitionDelay: menuOpen ? '280ms' : '0ms' }}
            className={`pt-6 border-t border-white/10 flex flex-col gap-3 spring-transition ${
              menuOpen ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
            }`}
          >
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                className="w-fit px-5 py-2.5 rounded-full bg-white/10 text-sm font-medium"
              >
                Sign out ({user?.name})
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-white/10 text-sm font-medium"
                >
                  Sign in
                </Link>
                <Link
                  to="/search"
                  onClick={() => setMenuOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-[#E5A910] text-[#0A0B0D] text-sm font-semibold"
                >
                  Book a bay
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default SignageNavbar;
