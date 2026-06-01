import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Car, LogOut, Search as SearchIcon, Calendar, BarChart3, Shield, Menu, X, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileOpen(false); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [mobileOpen]);

  if (!user) return null;

  const initial = (user.name?.[0] || '?').toUpperCase();
  const firstName = user.name?.split(' ')[0] || 'User';

  const isActive = (path: string) => location.pathname.startsWith(path);

  const navLinks = [
    { to: '/search', label: 'Find Parking', icon: SearchIcon, roles: ['driver'] },
    { to: '/bookings', label: 'My Bookings', icon: Calendar, roles: ['driver'] },
    { to: '/owner', label: 'Owner Portal', icon: BarChart3, roles: ['owner'] },
    { to: '/admin', label: 'Admin Panel', icon: Shield, roles: ['admin'] },
  ].filter(link => link.roles.includes(user.role));

  const handleLogout = () => {
    logout();
    navigate('/login');
    setMobileOpen(false);
  };

  return (
    <>
      <nav className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#0A0807]/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-3 md:px-8">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="relative">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-[0_0_20px_-5px_rgba(249,115,22,0.6)]">
                <Car className="w-4 h-4 text-white" strokeWidth={2.5} />
              </div>
            </div>
            <span className="text-base font-bold tracking-tight text-stone-50">
              ParkIt
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-1 p-1 rounded-full border border-white/[0.06] bg-white/[0.02]">
            {navLinks.map(link => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                    isActive(link.to)
                      ? 'bg-gradient-to-b from-white/[0.08] to-white/[0.04] text-stone-50 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]'
                      : 'text-stone-400 hover:text-stone-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                  {link.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center gap-2.5 pl-1.5 h-9 pr-2 hover:bg-white/5 rounded-full cursor-pointer border border-white/[0.06]">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-xs font-semibold text-white">
                      {initial}
                    </div>
                    <div className="text-left pr-1">
                      <div className="text-xs font-medium text-stone-100 leading-none">{firstName}</div>
                    </div>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 bg-[#14110F] border-white/[0.06] text-white p-1.5 rounded-xl shadow-2xl">
                  <DropdownMenuLabel className="flex flex-col gap-0.5 p-2.5">
                    <span className="text-sm font-semibold text-stone-50">{user.name}</span>
                    <span className="text-xs text-stone-500 truncate">{user.email}</span>
                    <div className="mt-2">
                      <Badge variant="outline" className="bg-orange-500/10 text-orange-400 border-orange-500/20 capitalize font-medium text-[10px] px-2 py-0.5 rounded-full">
                        {user.role}
                      </Badge>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-white/[0.06]" />
                  {user.role === 'driver' && (
                    <>
                      <DropdownMenuItem
                        onClick={() => navigate('/profile')}
                        className="text-stone-300 hover:text-stone-50 hover:bg-white/5 focus:text-stone-50 focus:bg-white/5 rounded-lg py-2 cursor-pointer gap-2.5"
                      >
                        <Car className="w-4 h-4 text-orange-400" strokeWidth={2} />
                        My Vehicles
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="bg-white/[0.06]" />
                    </>
                  )}
                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 focus:text-rose-300 focus:bg-rose-500/10 rounded-lg py-2 cursor-pointer gap-2.5"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(o => !o)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden w-9 h-9 rounded-full border border-white/[0.06] bg-white/[0.02] text-stone-300 hover:text-stone-50 cursor-pointer"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </nav>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden animate-fadeIn">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute top-16 left-3 right-3 bg-[#14110F] border border-white/[0.06] p-2 space-y-1 rounded-2xl shadow-2xl">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] mb-1">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-sm font-semibold text-white">
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-stone-50 text-sm truncate">{user.name}</div>
                <div className="text-xs text-stone-500 truncate">{user.email}</div>
              </div>
            </div>

            {navLinks.map(link => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors text-sm ${
                    isActive(link.to)
                      ? 'bg-gradient-to-r from-orange-500/20 to-amber-500/10 text-stone-50 border border-orange-500/20'
                      : 'text-stone-300 hover:bg-white/5 hover:text-stone-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {link.label}
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-40" />
                </Link>
              );
            })}

            {user.role === 'driver' && (
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors text-sm ${
                  isActive('/profile')
                    ? 'bg-gradient-to-r from-orange-500/20 to-amber-500/10 text-stone-50 border border-orange-500/20'
                    : 'text-stone-300 hover:bg-white/5 hover:text-stone-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Car className="w-4 h-4 text-orange-400" />
                  My Vehicles
                </span>
                <ChevronRight className="w-4 h-4 opacity-40" />
              </Link>
            )}

            <Button
              variant="outline"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-rose-400 hover:bg-rose-500/10 font-medium mt-1 border-rose-500/20 cursor-pointer bg-transparent text-sm"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
