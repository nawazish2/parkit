import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Car, Mail, Lock, User, ArrowRight, Loader2, Eye, EyeOff, Car as DriverIcon, Building2, CheckCircle2, Sparkles } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const Register: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', role: 'driver' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!form.name.trim()) errors.name = 'Full name is required';
    if (!form.email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = 'Enter a valid email';
    if (!form.password) errors.password = 'Password is required';
    else if (form.password.length < 6) errors.password = 'Password must be at least 6 characters';
    if (form.password !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/register', form);
      login(res.data.token, res.data.user);
      toast({ title: 'Account created', description: 'Welcome to ParkIt.', variant: 'success' });
      const role = res.data.user.role;
      if (role === 'owner') navigate('/owner');
      else navigate('/search');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const roleOptions = [
    { value: 'driver', label: 'Driver', desc: 'Find and book slots fast', Icon: DriverIcon },
    { value: 'owner', label: 'Property Owner', desc: 'List lots and manage revenue', Icon: Building2 },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0A0807] text-stone-50">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-10rem] top-12 h-[28rem] w-[28rem] rounded-full bg-orange-600/[0.08] blur-3xl" />
        <div className="absolute right-[-10rem] bottom-0 h-[28rem] w-[28rem] rounded-full bg-amber-500/[0.06] blur-3xl" />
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

      <div className="relative mx-auto flex min-h-screen w-full max-w-2xl items-center px-5 py-10">
        <div className="w-full">
          <div className="mb-8 text-center">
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
                Get started
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-stone-50">Create your account</h2>
              <p className="mt-1.5 text-sm text-stone-500">Choose your role and start in seconds.</p>

              {error && (
                <div className="mt-5 rounded-xl border border-rose-500/20 bg-rose-500/[0.07] px-4 py-3 text-sm text-rose-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-7 space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-stone-400">I am a…</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {roleOptions.map((opt) => {
                      const isSelected = form.role === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setForm({ ...form, role: opt.value })}
                          className={`relative rounded-xl border p-4 text-left transition-all ${
                            isSelected
                              ? 'border-orange-500/50 bg-gradient-to-br from-orange-500/[0.08] to-amber-500/[0.04] shadow-[0_0_0_3px_rgba(249,115,22,0.08)]'
                              : 'border-white/[0.06] bg-white/[0.01] hover:bg-white/[0.03] hover:border-white/[0.1]'
                          }`}
                        >
                          {isSelected && (
                            <div className="absolute top-3 right-3 w-4 h-4 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center">
                              <CheckCircle2 className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                            </div>
                          )}
                          <div className={`mb-2.5 w-9 h-9 rounded-lg flex items-center justify-center border ${
                            isSelected
                              ? 'bg-gradient-to-br from-amber-500/20 to-orange-500/15 border-orange-500/30 text-orange-400'
                              : 'bg-white/[0.03] border-white/[0.06] text-stone-500'
                          }`}>
                            <opt.Icon className="h-4 w-4" />
                          </div>
                          <p className="text-sm font-semibold text-stone-50">{opt.label}</p>
                          <p className="mt-0.5 text-xs text-stone-500 leading-snug">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-stone-400">Full name</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" />
                    <Input
                      id="register-name"
                      type="text"
                      placeholder="John Smith"
                      className={`h-11 rounded-xl border-white/[0.06] bg-[#0F0D0B] pl-10 text-stone-50 placeholder:text-stone-600 focus:border-orange-500/50 ${fieldErrors.name ? 'border-rose-500/50' : ''}`}
                      value={form.name}
                      onChange={e => { setForm({ ...form, name: e.target.value }); if (fieldErrors.name) setFieldErrors(p => ({ ...p, name: '' })); }}
                      required
                    />
                  </div>
                  {fieldErrors.name && <p className="text-xs text-rose-400">{fieldErrors.name}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-stone-400">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" />
                    <Input
                      id="register-email"
                      type="email"
                      placeholder="you@example.com"
                      className={`h-11 rounded-xl border-white/[0.06] bg-[#0F0D0B] pl-10 text-stone-50 placeholder:text-stone-600 focus:border-orange-500/50 ${fieldErrors.email ? 'border-rose-500/50' : ''}`}
                      value={form.email}
                      onChange={e => { setForm({ ...form, email: e.target.value }); if (fieldErrors.email) setFieldErrors(p => ({ ...p, email: '' })); }}
                      required
                    />
                  </div>
                  {fieldErrors.email && <p className="text-xs text-rose-400">{fieldErrors.email}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-stone-400">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" />
                      <Input
                        id="register-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Min 6 chars"
                        className={`h-11 rounded-xl border-white/[0.06] bg-[#0F0D0B] pl-10 pr-10 text-stone-50 placeholder:text-stone-600 focus:border-orange-500/50 ${fieldErrors.password ? 'border-rose-500/50' : ''}`}
                        value={form.password}
                        onChange={e => { setForm({ ...form, password: e.target.value }); if (fieldErrors.password) setFieldErrors(p => ({ ...p, password: '' })); }}
                        minLength={6}
                        required
                      />
                      <button type="button" onClick={() => setShowPassword(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-600 hover:text-stone-300">
                        {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    {fieldErrors.password && <p className="text-xs text-rose-400">{fieldErrors.password}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-stone-400">Confirm password</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" />
                      <Input
                        id="register-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Re-enter"
                        className={`h-11 rounded-xl border-white/[0.06] bg-[#0F0D0B] pl-10 text-stone-50 placeholder:text-stone-600 focus:border-orange-500/50 ${fieldErrors.confirmPassword ? 'border-rose-500/50' : ''}`}
                        value={form.confirmPassword}
                        onChange={e => { setForm({ ...form, confirmPassword: e.target.value }); if (fieldErrors.confirmPassword) setFieldErrors(p => ({ ...p, confirmPassword: '' })); }}
                      />
                    </div>
                    {fieldErrors.confirmPassword && <p className="text-xs text-rose-400">{fieldErrors.confirmPassword}</p>}
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] px-3.5 py-2.5 text-xs text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  Your role determines your default dashboard.
                </div>

                <Button
                  id="register-submit"
                  type="submit"
                  className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-sm font-semibold text-white shadow-[0_0_24px_-8px_rgba(249,115,22,0.6)] hover:from-amber-400 hover:to-orange-500 cursor-pointer"
                  disabled={loading}
                >
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating account…</> : <>Create account <ArrowRight className="h-4 w-4" /></>}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-stone-500">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-stone-50 hover:text-orange-400 transition-colors">Sign in</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
