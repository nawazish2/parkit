import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Car, Mail, Lock, ArrowRight, Loader2, Eye, EyeOff, Zap, QrCode, ShieldCheck, Sparkles } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [showPassword, setShowPassword] = useState(false);

  const validate = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    if (!form.email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = 'Enter a valid email address';
    if (!form.password) errors.password = 'Password is required';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', form);
      login(res.data.token, res.data.user);
      toast({ title: 'Welcome back', description: 'Signed in successfully.', variant: 'success' });
      const role = res.data.user.role;
      if (role === 'admin') navigate('/admin');
      else if (role === 'owner') navigate('/owner');
      else navigate('/search');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0A0807] text-stone-50">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-[-10rem] h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-orange-600/[0.08] blur-3xl" />
        <div className="absolute right-[-8rem] bottom-[-6rem] h-[26rem] w-[26rem] rounded-full bg-amber-500/[0.06] blur-3xl" />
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

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-12 px-5 py-10 md:grid-cols-2 md:px-8">
        <section className="hidden md:block">
          <Link to="/" className="mb-10 inline-flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-[0_0_24px_-4px_rgba(249,115,22,0.6)]">
              <Car className="h-4 w-4 text-white" strokeWidth={2.5} />
            </div>
            <span className="text-base font-bold tracking-tight">ParkIt</span>
          </Link>

          <h1 className="max-w-md text-4xl lg:text-5xl font-bold leading-[1.05] tracking-tight">
            Sign in to your
            <br />
            <span className="gradient-text">parking workspace.</span>
          </h1>
          <p className="mt-5 max-w-md text-stone-400 leading-relaxed">
            Real-time slots, secure checkout, and dashboards for drivers, owners, and admins.
          </p>

          <div className="mt-10 space-y-3 max-w-md">
            {[
              { icon: Zap, text: 'Real-time lot availability and booking sync' },
              { icon: QrCode, text: 'Instant QR pass generation after booking' },
              { icon: ShieldCheck, text: 'Role-based access for drivers, owners, admins' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-orange-400" strokeWidth={1.8} />
                </div>
                <span className="text-sm text-stone-300">{text}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="w-full max-w-md mx-auto md:mx-0">
          <div className="mb-6 md:hidden">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-[0_0_24px_-4px_rgba(249,115,22,0.6)]">
                <Car className="h-4 w-4 text-white" strokeWidth={2.5} />
              </div>
              <span className="text-base font-bold tracking-tight">ParkIt</span>
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#14110F] shadow-2xl">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
            <div className="relative p-7 sm:p-8">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-medium text-orange-400 mb-4">
                <Sparkles className="h-3 w-3" />
                Welcome back
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-stone-50">Sign in</h2>
              <p className="mt-1.5 text-sm text-stone-500">Enter your credentials to continue.</p>

              {error && (
                <div className="mt-5 animate-fadeIn rounded-xl border border-rose-500/20 bg-rose-500/[0.07] px-4 py-3 text-sm text-rose-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-7 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-stone-400">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" />
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@example.com"
                      className={`h-11 rounded-xl border-white/[0.06] bg-[#0F0D0B] pl-10 text-stone-50 placeholder:text-stone-600 focus:border-orange-500/50 ${fieldErrors.email ? 'border-rose-500/50' : ''}`}
                      value={form.email}
                      onChange={e => { setForm({ ...form, email: e.target.value }); if (fieldErrors.email) setFieldErrors(p => ({ ...p, email: undefined })); }}
                      required
                    />
                  </div>
                  {fieldErrors.email && <p className="text-xs text-rose-400">{fieldErrors.email}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-stone-400">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Your password"
                      className={`h-11 rounded-xl border-white/[0.06] bg-[#0F0D0B] pl-10 pr-10 text-stone-50 placeholder:text-stone-600 focus:border-orange-500/50 ${fieldErrors.password ? 'border-rose-500/50' : ''}`}
                      value={form.password}
                      onChange={e => { setForm({ ...form, password: e.target.value }); if (fieldErrors.password) setFieldErrors(p => ({ ...p, password: undefined })); }}
                      required
                    />
                    <button type="button" onClick={() => setShowPassword(p => !p)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-600 hover:text-stone-300">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && <p className="text-xs text-rose-400">{fieldErrors.password}</p>}
                </div>

                <Button
                  id="login-submit"
                  type="submit"
                  className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-sm font-semibold text-white shadow-[0_0_24px_-8px_rgba(249,115,22,0.6)] hover:from-amber-400 hover:to-orange-500 cursor-pointer"
                  disabled={loading}
                >
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in…</> : <>Sign in <ArrowRight className="h-4 w-4" /></>}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-stone-500">
                Don&apos;t have an account?{' '}
                <Link to="/register" className="font-semibold text-stone-50 hover:text-orange-400 transition-colors">Create one</Link>
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Login;
