import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SignageNavbar from '../components/SignageNavbar';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../utils/errors';

const DEMO_ACCOUNTS = [
  { role: 'Driver', email: 'driver@demo.com', pass: 'demo1234', dest: '/search' },
  { role: 'Owner', email: 'owner@demo.com', pass: 'demo1234', dest: '/owner' },
  { role: 'Admin', email: 'admin@demo.com', pass: 'demo1234', dest: '/admin' },
];

const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submitCredentials = async (em: string, pw: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email: em, password: pw });
      login(res.data.token, res.data.user);
      if (from) {
        navigate(from, { replace: true });
      } else if (res.data.user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (res.data.user.role === 'owner') {
        navigate('/owner', { replace: true });
      } else {
        navigate('/search', { replace: true });
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Sign in failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCredentials(email, password);
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-[#0A0B0D] flex flex-col relative">
      <div className="grain-overlay" aria-hidden="true" />
      <SignageNavbar variant="concrete" />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bezel-light">
          <div className="bezel-light-core overflow-hidden">
            <div className="p-7 bg-[#0A0B0D] text-[#FAF9F6]">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#E5A910]">
                ParkIt Access
              </span>
              <h1 className="text-[30px] font-semibold tracking-[-0.03em] leading-tight mt-1.5">
                Welcome{' '}
                <span className="font-editorial italic font-normal text-[#D4D7DF]">back.</span>
              </h1>
            </div>

            <form onSubmit={handleSubmit} className="p-7 flex flex-col gap-5">
              {error && (
                <div className="p-3.5 rounded-2xl bg-[#FEE2E2]/80 ring-1 ring-[#DC2626]/25 font-mono-tech text-xs text-[#B91C1C]">
                  {error}
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#6A6E78]">
                  Email
                </span>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="px-4 py-3 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/12 focus:ring-2 focus:ring-[#0A0B0D] text-sm font-medium focus:outline-none spring-transition"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#6A6E78]">
                  Password
                </span>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="px-4 py-3 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/12 focus:ring-2 focus:ring-[#0A0B0D] text-sm font-medium focus:outline-none spring-transition"
                />
              </label>

              <button
                id="login-submit"
                type="submit"
                disabled={loading}
                className="group mt-1 pl-5 pr-2 py-2.5 rounded-full bg-[#0A0B0D] hover:bg-[#1A1C22] text-[#FAF9F6] font-semibold text-sm flex items-center justify-between cursor-pointer spring-transition active:scale-[0.98]"
              >
                <span className="pl-1">{loading ? 'Signing in...' : 'Sign in'}</span>
                <span className="w-8 h-8 rounded-full bg-[#E5A910] text-[#0A0B0D] flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                </span>
              </button>

              <div className="pt-5 border-t border-[#0A0B0D]/[0.08]">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#828690] mb-3">
                  Sandbox demo accounts (demo1234)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.role}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword(acc.pass);
                      }}
                      className="py-2 px-2 rounded-full bg-[#FAF9F6] hover:bg-[#0A0B0D] hover:text-[#FAF9F6] ring-1 ring-[#0A0B0D]/[0.08] font-mono-tech text-[11px] font-medium spring-transition cursor-pointer"
                    >
                      {acc.role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-center text-xs text-[#6A6E78] pt-1">
                New to ParkIt?{' '}
                <Link to="/register" className="font-semibold text-[#0A0B0D] hover:underline">
                  Create an account
                </Link>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Login;
