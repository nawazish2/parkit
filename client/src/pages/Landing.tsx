import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Car,
  CheckCircle2,
  CreditCard,
  Menu,
  QrCode,
  Search,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import AppFooter from '@/components/AppFooter';

const Landing: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.style.scrollBehavior = 'smooth';
    return () => {
      document.documentElement.style.scrollBehavior = '';
    };
  }, []);

  const navLinks = [
    { href: '#features', label: 'Features' },
    { href: '#dashboard', label: 'Dashboard' },
    { href: '#roles', label: 'Solutions' },
  ];

  const stats = [
    { value: '300+', label: 'Slots Live' },
    { value: '20', label: 'Lots Managed' },
    { value: '99.9%', label: 'Sync Uptime' },
    { value: '<2 min', label: 'Avg Booking' },
  ];

  return (
    <div className="min-h-screen bg-[#0A0807] text-stone-50 selection:bg-orange-500/30">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-[-12rem] h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-orange-600/[0.08] blur-3xl" />
        <div className="absolute right-[-10rem] top-[20rem] h-[28rem] w-[28rem] rounded-full bg-amber-500/[0.06] blur-3xl" />
        <div className="absolute left-[-10rem] bottom-[10rem] h-[24rem] w-[24rem] rounded-full bg-orange-500/[0.05] blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.015]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)",
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse at center, black 0%, transparent 70%)',
          }}
        />
      </div>

      <header className="sticky top-0 z-50">
        <div className="absolute inset-0 bg-[#0A0807]/70 backdrop-blur-xl backdrop-saturate-150 border-b border-white/[0.06]" />
        <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3 md:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="relative">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-[0_0_24px_-4px_rgba(249,115,22,0.6)]">
                <Car className="h-4 w-4 text-white" strokeWidth={2.5} />
              </div>
            </div>
            <span className="text-base font-bold tracking-tight">ParkIt</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="px-3.5 py-1.5 text-sm font-medium text-stone-400 rounded-full transition-colors hover:text-stone-50 hover:bg-white/[0.04]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link to="/login" className="px-3.5 py-1.5 text-sm font-medium text-stone-300 rounded-full transition-colors hover:text-stone-50">
              Sign in
            </Link>
            <Link to="/register">
              <Button className="cursor-pointer rounded-full bg-gradient-to-b from-amber-500 to-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)] hover:from-amber-400 hover:to-orange-500 transition-all">
                Get started
              </Button>
            </Link>
          </div>

          <button
            aria-label="Toggle menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="rounded-full border border-white/[0.06] bg-white/[0.02] p-2 text-stone-300 transition-colors hover:text-stone-50 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="relative border-t border-white/[0.06] bg-[#0A0807]/95 backdrop-blur-xl md:hidden">
            <div className="space-y-1 px-4 py-4">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-stone-300 hover:bg-white/[0.04]"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </a>
              ))}
              <div className="space-y-2 border-t border-white/[0.06] pt-3 mt-2">
                <Link to="/login" className="block rounded-lg px-3 py-2 text-sm font-medium text-stone-300 hover:bg-white/[0.04]" onClick={() => setMobileMenuOpen(false)}>
                  Sign in
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button className="w-full cursor-pointer rounded-full bg-gradient-to-b from-amber-500 to-orange-600 py-2 font-semibold text-white shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)]">
                    Get started
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <section className="relative mx-auto w-full max-w-6xl px-5 pb-20 pt-16 md:px-8 md:pb-32 md:pt-24">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-1 text-xs text-stone-300 mb-6">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-orange-500" />
            </span>
            <span className="text-stone-400">Live in</span>
            <span className="font-medium text-stone-100">6 cities</span>
          </div>

          <h1 className="text-[2.5rem] sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-[1.05] tracking-tight">
            Parking,
            <br />
            <span className="gradient-text">finally solved.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base sm:text-lg text-stone-400 leading-relaxed">
            ParkIt turns parking chaos into a real-time control system. Drivers book in seconds, owners run their lots like a product.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/register">
              <Button className="h-12 cursor-pointer gap-2 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 px-7 text-base font-semibold text-white shadow-[0_0_30px_-8px_rgba(249,115,22,0.6)] hover:from-amber-400 hover:to-orange-500 transition-all">
                Book a slot
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="outline" className="h-12 cursor-pointer rounded-full border-white/[0.08] bg-white/[0.02] px-7 text-base font-semibold text-stone-100 hover:bg-white/[0.05] transition-colors">
                List your lot
              </Button>
            </Link>
          </div>

          <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            {stats.map((item) => (
              <div key={item.label}>
                <div className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-50 tabular-nums">{item.value}</div>
                <div className="mt-1 text-xs text-stone-500">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <div className="max-w-2xl mb-12">
          <div className="text-xs font-medium text-orange-400 mb-3 uppercase tracking-wider">Capabilities</div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight">Built for the way<br />you actually park.</h2>
          <p className="mt-4 text-stone-400 max-w-xl">Three primitives that change everything. Designed to remove friction from booking and give owners true operational visibility.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              icon: Zap,
              title: 'Real-time slots',
              text: 'Live inventory that updates the moment a slot is taken. No refresh, no stale grids.',
            },
            {
              icon: QrCode,
              title: 'Instant QR pass',
              text: 'Every booking ships with a scannable pass for frictionless gate entry.',
            },
            {
              icon: CreditCard,
              title: 'Secure checkout',
              text: 'Razorpay-powered flow with UPI, cards, and a transparent payment trail.',
            },
          ].map(({ icon: Icon, title, text }, i) => (
            <div
              key={title}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-6 transition-all hover:border-white/[0.12]"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
              <div className="relative">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20 flex items-center justify-center mb-5">
                  <Icon className="h-5 w-5 text-orange-400" strokeWidth={1.8} />
                </div>
                <h3 className="text-lg font-semibold text-stone-50 tracking-tight">{title}</h3>
                <p className="mt-2 text-sm text-stone-400 leading-relaxed">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="dashboard" className="relative border-y border-white/[0.06] bg-[#0F0D0B] overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-orange-600/[0.06] blur-3xl" />

        <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 py-16 md:grid-cols-2 md:px-8 md:py-24">
          <div>
            <div className="text-xs font-medium text-orange-400 mb-3 uppercase tracking-wider">Operations</div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight">A dashboard,<br />not a spreadsheet.</h2>
            <p className="mt-5 max-w-md text-stone-400 leading-relaxed">
              ParkIt is structured like an operations tool, not just a booking form. Track occupancy, revenue, and dwell time with role-based views.
            </p>

            <ul className="mt-8 space-y-3.5">
              {[
                'KPI cards for occupancy, revenue, and dwell time',
                'Filter-friendly tables for lot-level audits',
                'Drill-down from summary cards to operational detail',
                'State coverage for loading, empty, error, and partial data',
              ].map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm text-stone-300">
                  <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-orange-500/30">
                    <CheckCircle2 className="h-3 w-3 text-orange-400" strokeWidth={2.5} />
                  </div>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-orange-500/10 to-amber-500/5 blur-2xl" />
            <div className="relative rounded-2xl border border-white/[0.08] bg-[#14110F] p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-stone-600" />
                  <div className="w-2 h-2 rounded-full bg-stone-600" />
                  <div className="w-2 h-2 rounded-full bg-stone-600" />
                </div>
                <div className="text-[10px] font-medium text-stone-500 uppercase tracking-wider">Owner Dashboard</div>
                <div className="w-12" />
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                {[
                  { label: 'Revenue', value: '₹12.4k', trend: '+18%', color: 'text-emerald-400' },
                  { label: 'Occupancy', value: '84%', trend: '+4%', color: 'text-emerald-400' },
                  { label: 'Bookings', value: '58', trend: '+12%', color: 'text-emerald-400' },
                  { label: 'Dwell', value: '2.6h', trend: '-6%', color: 'text-rose-400' },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                    <p className="text-[10px] uppercase tracking-wider text-stone-500 font-medium">{kpi.label}</p>
                    <p className="mt-1.5 text-lg font-bold text-stone-50 tabular-nums">{kpi.value}</p>
                    <p className={`text-[10px] mt-0.5 font-medium ${kpi.color}`}>{kpi.trend} vs last week</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <div className="flex items-center justify-between text-[10px] text-stone-500 mb-3">
                  <span className="uppercase tracking-wider font-medium">7-day trend</span>
                  <span>Revenue</span>
                </div>
                <div className="flex h-20 items-end gap-1.5">
                  {[38, 52, 46, 61, 58, 72, 84].map((value, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t-md bg-gradient-to-t from-amber-500/40 to-orange-400/80"
                      style={{ height: `${value}%` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="roles" className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <div className="max-w-2xl mb-12">
          <div className="text-xs font-medium text-orange-400 mb-3 uppercase tracking-wider">Solutions</div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight">One platform,<br />two sides.</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-8 transition-all hover:border-white/[0.12]">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-orange-500/[0.04] to-transparent" />
            <div className="relative">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/15 border border-orange-500/20 flex items-center justify-center mb-6">
                <Search className="h-5 w-5 text-orange-400" strokeWidth={1.8} />
              </div>
              <h3 className="text-2xl font-semibold tracking-tight">For drivers</h3>
              <p className="mt-3 text-sm text-stone-400 leading-relaxed">Real-time lot search, instant booking, and a QR pass that gets you through the gate in seconds.</p>
              <ul className="mt-5 space-y-2 text-sm text-stone-300">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-orange-400" /> Live availability across cities</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-orange-400" /> Fast checkout, transparent pricing</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-orange-400" /> QR-based entry and exits</li>
              </ul>
              <Link to="/register" className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-stone-50 hover:text-orange-400 transition-colors">
                Join as driver
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-8 transition-all hover:border-white/[0.12]">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-amber-500/[0.04] to-transparent" />
            <div className="relative">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/15 border border-orange-500/20 flex items-center justify-center mb-6">
                <BarChart3 className="h-5 w-5 text-orange-400" strokeWidth={1.8} />
              </div>
              <h3 className="text-2xl font-semibold tracking-tight">For owners</h3>
              <p className="mt-3 text-sm text-stone-400 leading-relaxed">Manage inventory, track revenue, and monitor performance with a dashboard built for operations.</p>
              <ul className="mt-5 space-y-2 text-sm text-stone-300">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-orange-400" /> 7-day revenue and occupancy trends</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-orange-400" /> 1-click onboarding for new lots</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-orange-400" /> Actionable operational metrics</li>
              </ul>
              <Link to="/register" className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-stone-50 hover:text-orange-400 transition-colors">
                List your lot
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 md:px-8 md:pb-32">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-white/[0.08] bg-[#14110F] p-10 md:p-16 text-center">
          <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-60 w-[40rem] rounded-full bg-orange-500/[0.12] blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 right-0 h-60 w-60 rounded-full bg-amber-500/[0.08] blur-3xl" />

          <div className="relative">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1 text-xs text-stone-300 mb-5">
              <Sparkles className="h-3 w-3 text-orange-400" />
              Ready in under two minutes
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight max-w-2xl mx-auto">
              Stop circling the block.
            </h2>
            <p className="mx-auto mt-4 max-w-md text-sm sm:text-base text-stone-400 leading-relaxed">
              Create an account and move from manual slot coordination to a real-time parking operation.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to="/register">
                <Button className="h-12 cursor-pointer gap-2 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 px-7 text-base font-semibold text-white shadow-[0_0_30px_-8px_rgba(249,115,22,0.6)] hover:from-amber-400 hover:to-orange-500 transition-all">
                  Create account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="outline" className="h-12 cursor-pointer rounded-full border-white/[0.08] bg-transparent px-7 text-base font-semibold text-stone-100 hover:bg-white/[0.04] transition-colors">
                  Sign in
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <AppFooter />
    </div>
  );
};

export default Landing;
