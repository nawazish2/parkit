import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SignageNavbar from '../components/SignageNavbar';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../utils/errors';

const Register: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'driver' | 'owner'>('driver');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/register', { name, email, password, role });
      login(res.data.token, res.data.user);
      navigate(role === 'owner' ? '/owner' : '/search', { replace: true });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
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
                New Account
              </span>
              <h1 className="text-[30px] font-semibold tracking-[-0.03em] leading-tight mt-1.5">
                Join{' '}
                <span className="font-editorial italic font-normal text-[#D4D7DF]">ParkIt.</span>
              </h1>
            </div>

            <form onSubmit={handleSubmit} className="p-7 flex flex-col gap-4">
              {error && (
                <div className="p-3.5 rounded-2xl bg-[#FEE2E2]/80 ring-1 ring-[#DC2626]/25 font-mono-tech text-xs text-[#B91C1C]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#F2F0EB]">
                {(['driver', 'owner'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-2 rounded-full text-xs font-semibold spring-transition cursor-pointer ${
                      role === r
                        ? 'bg-[#0A0B0D] text-[#FAF9F6]'
                        : 'text-[#555861] hover:text-[#0A0B0D]'
                    }`}
                  >
                    {r === 'driver' ? 'Driver' : 'Garage owner'}
                  </button>
                ))}
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#6A6E78]">
                  Full name
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Verma"
                  className="px-4 py-3 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/12 focus:ring-2 focus:ring-[#0A0B0D] text-sm focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#6A6E78]">
                  Email
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="px-4 py-3 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/12 focus:ring-2 focus:ring-[#0A0B0D] text-sm focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#6A6E78]">
                  Password (min 8 characters)
                </span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="px-4 py-3 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/12 focus:ring-2 focus:ring-[#0A0B0D] text-sm focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className="group mt-1 pl-5 pr-2 py-2.5 rounded-full bg-[#0A0B0D] hover:bg-[#1A1C22] text-[#FAF9F6] font-semibold text-sm flex items-center justify-between cursor-pointer spring-transition active:scale-[0.98]"
              >
                <span className="pl-1">{loading ? 'Creating account...' : 'Create account'}</span>
                <span className="w-8 h-8 rounded-full bg-[#E5A910] text-[#0A0B0D] flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                </span>
              </button>

              <div className="text-center text-xs text-[#6A6E78] pt-1">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-[#0A0B0D] hover:underline">
                  Sign in
                </Link>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Register;
