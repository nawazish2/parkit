import React from 'react';
import { Link } from 'react-router-dom';
import { Car, ArrowRight, Mail } from 'lucide-react';

const GithubIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

const TwitterIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
  </svg>
);

const LinkedinIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const AppFooter: React.FC = () => {
  const year = new Date().getFullYear();

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    alert('Thank you for subscribing to ParkIt updates!');
  };

  return (
    <footer className="relative border-t border-white/[0.06] bg-[#070605] overflow-hidden">
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-64 w-[600px] rounded-full bg-orange-600/[0.06] blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 right-0 h-72 w-72 rounded-full bg-amber-500/[0.05] blur-3xl" />

      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-5">
            <div className="flex items-center gap-2.5 text-stone-50">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)]">
                <Car className="w-4 h-4 text-white" strokeWidth={2.5} />
              </div>
              <span className="text-base font-bold tracking-tight">ParkIt</span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-stone-400">
              Smart parking infrastructure for modern drivers and lot owners. Real-time slots, seamless payments, and a dashboard that actually works.
            </p>
            <div className="flex items-center gap-1 text-stone-500">
              {[
                { Icon: TwitterIcon, label: 'Twitter', href: 'https://twitter.com' },
                { Icon: GithubIcon, label: 'GitHub', href: 'https://github.com' },
                { Icon: LinkedinIcon, label: 'LinkedIn', href: 'https://linkedin.com' },
              ].map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-full border border-white/[0.06] bg-white/[0.02] flex items-center justify-center text-stone-500 hover:text-stone-50 hover:border-white/[0.12] transition-colors"
                  aria-label={label}
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-3">
            <div>
              <h3 className="text-xs font-semibold text-stone-200 tracking-wider uppercase">Product</h3>
              <ul className="mt-4 space-y-2.5">
                <li><Link to="/search" className="text-sm text-stone-400 hover:text-stone-50 transition-colors">Search Lots</Link></li>
                <li><Link to="/bookings" className="text-sm text-stone-400 hover:text-stone-50 transition-colors">Live Bookings</Link></li>
                <li><a href="#features" className="text-sm text-stone-400 hover:text-stone-50 transition-colors">Features</a></li>
                <li><a href="#dashboard" className="text-sm text-stone-400 hover:text-stone-50 transition-colors">Operations</a></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-stone-200 tracking-wider uppercase">Solutions</h3>
              <ul className="mt-4 space-y-2.5">
                <li><a href="#roles" className="text-sm text-stone-400 hover:text-stone-50 transition-colors">For Drivers</a></li>
                <li><a href="#roles" className="text-sm text-stone-400 hover:text-stone-50 transition-colors">For Lot Owners</a></li>
                <li><a href="#" className="text-sm text-stone-400 hover:text-stone-50 transition-colors">Valet Integration</a></li>
                <li><a href="#" className="text-sm text-stone-400 hover:text-stone-50 transition-colors">Enterprise API</a></li>
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-xs font-semibold text-stone-200 tracking-wider uppercase">Stay in the loop</h3>
              <p className="mt-4 text-xs text-stone-500 leading-relaxed">
                Product updates, urban mobility news, and parking insights. No spam.
              </p>
              <form onSubmit={handleSubscribe} className="mt-3 flex gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-600" />
                  <input
                    type="email"
                    required
                    placeholder="you@email.com"
                    className="w-full rounded-lg border border-white/[0.06] bg-white/[0.02] py-2 pl-9 pr-3 text-xs text-stone-100 placeholder-stone-600 outline-none transition-all focus:border-orange-500/50 focus:bg-white/[0.04]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-gradient-to-b from-amber-500 to-orange-600 px-3 py-2 text-xs font-semibold text-white transition-all hover:from-amber-400 hover:to-orange-500 shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)] active:scale-[0.98]"
                >
                  Join
                  <ArrowRight className="h-3 w-3" />
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="mt-16 border-t border-white/[0.06] pt-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-stone-500">© {year} ParkIt. Crafted for cities that move.</span>
          <div className="flex items-center gap-5 text-xs text-stone-500">
            <a href="#" className="hover:text-stone-200 transition-colors">Privacy</a>
            <a href="#" className="hover:text-stone-200 transition-colors">Terms</a>
            <a href="#" className="hover:text-stone-200 transition-colors">Cookies</a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default AppFooter;
