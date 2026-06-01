import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import {
  BarChart as RechartsBarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts';
import {
  BarChart3, Plus, DollarSign, Percent, Calendar,
  CheckCircle2, Loader2, Building2, RefreshCw, AlertTriangle,
  TrendingUp, Package, Sparkles, ArrowUpRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import AppFooter from '../components/AppFooter';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import KpiCard from '../components/dashboard/KpiCard';
import StatusBanner from '../components/dashboard/StatusBanner';
import EmptyStateCard from '../components/dashboard/EmptyStateCard';
import DataSectionCard from '../components/dashboard/DataSectionCard';
import api from '../api/axios';
import type { ParkingLot } from '../types';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

interface OwnerStats {
  revenue: number;
  totalBookings: number;
  occupancyRate: number;
  chartData: { date: string; revenue: number }[];
  recentBookings: any[];
  lots: ParkingLot[];
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const dateStr = label ? new Date(label).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
    return (
      <div className="bg-[#14110F] border border-white/[0.08] px-3.5 py-2.5 shadow-2xl rounded-xl flex flex-col gap-1 z-50">
        <p className="text-[10px] uppercase font-semibold tracking-wider text-stone-500">{dateStr || label}</p>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-orange-500" />
          <p className="text-sm font-bold text-orange-400 tabular-nums">₹{payload[0].value.toFixed(0)}</p>
        </div>
      </div>
    );
  }
  return null;
};

const OwnerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [stats, setStats] = useState<OwnerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [lastBookingAt, setLastBookingAt] = useState<Date | null>(null);
  const [recentBookingFlash, setRecentBookingFlash] = useState(false);
  const [statsFlash, setStatsFlash] = useState(false);
  const [newBookingsCount, setNewBookingsCount] = useState(0);

  const [showModal, setShowModal] = useState(false);
  const [showBookingsModal, setShowBookingsModal] = useState(false);
  const [bookingSearch, setBookingSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [lotFilter, setLotFilter] = useState('all');
  const [newLot, setNewLot] = useState({
    name: '',
    address: '',
    city: '',
    pricePerHour: 50,
    amenities: 'CCTV, 24/7 Security, Valet',
  });
  const [creatingLot, setCreatingLot] = useState(false);
  const [lotError, setLotError] = useState('');

  const handleCancelBooking = async (bookingId: string) => {
    try {
      await api.post(`/bookings/${bookingId}/cancel`);
      toast({ title: 'Booking cancelled', description: 'The slot has been released.', variant: 'success' });
      await fetchStats(true);
    } catch (err: any) {
      toast({ title: 'Cancel failed', description: err.response?.data?.message || 'Could not cancel booking', variant: 'error' });
    }
  };

  const handleCompleteBooking = async (bookingId: string) => {
    try {
      await api.put(`/bookings/${bookingId}/complete`);
      toast({ title: 'Booking completed', description: 'Slot released and marked as completed.', variant: 'success' });
      await fetchStats(true);
    } catch (err: any) {
      toast({ title: 'Complete failed', description: err.response?.data?.message || 'Could not complete booking', variant: 'error' });
    }
  };

  const fetchStats = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    setFeedback('');
    try {
      const res = await api.get('/owner/stats');
      setStats(res.data);
      if (silent) setFeedback('Dashboard refreshed.');
    } catch (err) {
      console.error('Failed to fetch owner stats', err);
      setError('Failed to load dashboard. Please refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!stats?.lots?.length) return;

    const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001';
    const socket = io(SOCKET_URL, { reconnection: true });

    socket.on('connect', () => {
      setIsLiveConnected(true);
      stats.lots.forEach(lot => socket.emit('joinLot', lot.id));
    });

    socket.on('reconnect', () => {
      setIsLiveConnected(true);
      stats.lots.forEach(lot => socket.emit('joinLot', lot.id));
      fetchStats(true);
    });

    socket.on('slotUpdate', ({ slotId: _slotId, isAvailable }) => {
      setLastUpdated(new Date());
      if (!isAvailable) {
        setLastBookingAt(new Date());
        setStatsFlash(true);
        setTimeout(() => setStatsFlash(false), 2000);
        setNewBookingsCount(c => c + 1);
        fetchStats(true);
        setRecentBookingFlash(true);
        setTimeout(() => setRecentBookingFlash(false), 2500);
      } else {
        fetchStats(true);
      }
    });

    socket.on('bookingCreated', ({ slotNumber, lotName, amount }: { slotNumber: string; lotName: string; amount: number }) => {
      toast({
        title: `New booking at ${lotName}`,
        description: `Slot ${slotNumber} booked for ₹${amount}. Dashboard updated.`,
        variant: 'success',
      });
    });

    socket.on('disconnect', () => {
      setIsLiveConnected(false);
    });

    return () => {
      setIsLiveConnected(false);
      stats.lots.forEach(lot => socket.emit('leaveLot', lot.id));
      socket.disconnect();
    };
  }, [stats?.lots]);

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingLot(true);
    setLotError('');
    setFeedback('');
    try {
      const amenitiesArr = newLot.amenities.split(',').map(s => s.trim()).filter(Boolean);
      await api.post('/lots', {
        ...newLot,
        amenities: amenitiesArr,
        photos: ['https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=800'],
      });
      setShowModal(false);
      setNewLot({ name: '', address: '', city: '', pricePerHour: 50, amenities: 'CCTV, 24/7 Security, Valet' });
      await fetchStats(true);
      setFeedback('Lot submitted for approval.');
      toast({ title: 'Lot submitted', description: 'Your parking lot is pending approval.', variant: 'success' });
    } catch (err: any) {
      setLotError(err.response?.data?.message || 'Failed to create lot');
      toast({ title: 'Create lot failed', description: err.response?.data?.message || 'Failed to create lot', variant: 'error' });
    } finally {
      setCreatingLot(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col">
        <Navbar />
        <div className="flex-1 max-w-7xl mx-auto w-full px-5 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 transition-all ${statsFlash ? 'ring-1 ring-orange-500/30 rounded-2xl' : ''}`}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 h-80 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
            <div className="h-80 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
          </div>
          <div className="h-56 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-5">
          <div className="max-w-sm p-6 text-center space-y-4 bg-[#14110F] border border-white/[0.06] rounded-2xl">
            <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
            <h3 className="text-stone-50 font-bold text-lg">Failed to load dashboard</h3>
            <p className="text-stone-500 text-sm">{error}</p>
            <Button onClick={() => fetchStats()} className="w-full rounded-full bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold">Try again</Button>
          </div>
        </div>
      </div>
    );
  }

  const maxRevenue = Math.max(...stats.chartData.map(d => d.revenue), 1);

  const statCards = [
    {
      label: 'Total revenue',
      value: `₹${stats.revenue.toFixed(0)}`,
      icon: <DollarSign className="w-5 h-5" />,
      color: 'text-stone-50',
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-500/[0.08] border-emerald-500/20',
      sub: 'Confirmed bookings',
    },
    {
      label: 'Occupancy',
      value: `${stats.occupancyRate}%`,
      icon: <Percent className="w-5 h-5" />,
      color: 'text-stone-50',
      iconColor: 'text-orange-400',
      iconBg: 'bg-gradient-to-br from-amber-500/15 to-orange-500/10 border-orange-500/20',
      sub: 'Current slot usage',
    },
    {
      label: 'Bookings',
      value: stats.totalBookings.toString(),
      icon: <Calendar className="w-5 h-5" />,
      color: 'text-stone-50',
      iconColor: 'text-orange-400',
      iconBg: 'bg-gradient-to-br from-amber-500/15 to-orange-500/10 border-orange-500/20',
      sub: 'Click to view all',
      onClick: () => setShowBookingsModal(true),
    },
    {
      label: 'Properties',
      value: stats.lots.length.toString(),
      icon: <Building2 className="w-5 h-5" />,
      color: 'text-stone-50',
      iconColor: 'text-orange-400',
      iconBg: 'bg-gradient-to-br from-amber-500/15 to-orange-500/10 border-orange-500/20',
      sub: `${stats.lots.filter(l => l.status === 'approved').length} approved`,
    },
  ];

  return (
    <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col pb-16">
      <Navbar />

      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0">
        <div className="absolute left-[-6rem] top-24 h-80 w-80 rounded-full bg-orange-600/[0.05] blur-3xl" />
        <div className="absolute right-[-6rem] top-[28rem] h-96 w-96 rounded-full bg-amber-500/[0.04] blur-3xl" />
      </div>

      <main className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 w-full space-y-6 mt-6 relative z-10">
        <DashboardHeader
          icon={
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-orange-400" strokeWidth={1.8} />
            </div>
          }
          title="Owner dashboard"
          description="Monitor occupancy, revenue trends, and booking operations in one place."
          statusText={isLiveConnected ? 'Live — real-time updates active' : 'Connecting to live updates…'}
          statusDotClassName={isLiveConnected ? 'bg-emerald-500 animate-pulse' : 'bg-stone-500'}
          badges={[
            { label: 'KPI overview', className: 'bg-orange-500/[0.08] text-orange-400 border-orange-500/20' },
            { label: 'Live bookings', className: 'bg-emerald-500/[0.08] text-emerald-400 border-emerald-500/20' },
            { label: 'Property controls', className: 'bg-white/[0.04] text-stone-300 border-white/[0.06]' },
          ]}
          meta={
            <>
              {lastUpdated && <div className="mt-2.5 text-[10px] text-stone-500">Updated just now</div>}
              {lastBookingAt && (
                <div className="mt-1 text-[10px] text-emerald-400">
                  Last booking: {(() => { const secs = Math.floor((Date.now() - lastBookingAt.getTime()) / 1000); if (secs < 10) return 'just now'; if (secs < 60) return `${secs}s ago`; const mins = Math.floor(secs / 60); return `${mins}m ago`; })()}
                </div>
              )}
            </>
          }
          actions={
            <>
              <Button
                variant="outline"
                onClick={() => { setNewBookingsCount(0); fetchStats(true); }}
                disabled={refreshing}
                aria-label="Refresh owner dashboard"
                className="rounded-full border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] text-stone-200 font-semibold"
              >
                <RefreshCw className={`w-4 h-4 mr-1.5 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <label className="flex items-center gap-1.5 text-xs text-stone-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  onChange={(e) => {
                    if (e.target.checked) {
                      const id = window.setInterval(() => fetchStats(true), 30000);
                      (window as any).__ownerAutoRefresh = id;
                    } else {
                      const id = (window as any).__ownerAutoRefresh;
                      if (id) window.clearInterval(id);
                    }
                  }}
                  className="accent-orange-500"
                />
                Auto 30s
              </label>
              <Button
                id="add-lot-btn"
                onClick={() => setShowModal(true)}
                aria-label="Add parking lot"
                className="rounded-full bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)]"
              >
                <Plus className="w-4 h-4 mr-1" /> Add lot
              </Button>
            </>
          }
        />

        {error && <StatusBanner variant="error" message={error} />}
        {feedback && !error && <StatusBanner variant="success" message={feedback} />}

        <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 transition-all ${statsFlash ? 'ring-1 ring-orange-500/30 rounded-2xl' : ''}`}>
          {statCards.map((card) => (
            <KpiCard
              key={card.label}
              label={card.label}
              value={card.value}
              icon={card.icon}
              iconClassName={`${card.iconBg} ${card.iconColor}`}
              valueClassName={card.color}
              subtext={card.sub}
              onClick={card.onClick}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <DataSectionCard
            className="lg:col-span-2"
            gradient="diagonal"
            icon={
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5 text-orange-400" />
              </div>
            }
            title="7-day revenue"
            description="Daily revenue from confirmed bookings"
            actions={
              <div className="text-right">
                <div className="text-[10px] text-stone-500 uppercase tracking-wider font-semibold">7-day total</div>
                <div className="text-2xl font-bold text-stone-50 tabular-nums">
                  ₹{stats.chartData.reduce((s, d) => s + d.revenue, 0).toFixed(0)}
                </div>
              </div>
            }
          >
            <div className="h-72 w-full relative">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <RechartsBarChart data={stats.chartData} barGap={4}>
                    <defs>
                      <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FB923C" stopOpacity={0.95}/>
                        <stop offset="100%" stopColor="#F97316" stopOpacity={0.4}/>
                      </linearGradient>
                      <linearGradient id="barGradientMax" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FBBF24" stopOpacity={1}/>
                        <stop offset="100%" stopColor="#FB923C" stopOpacity={0.5}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      stroke="#78716C"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={val => {
                        const d = new Date(val);
                        return d.toLocaleDateString('en-IN', { weekday: 'short' });
                      }}
                    />
                    <YAxis
                      stroke="#78716C"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={val => `₹${val}`}
                      width={55}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(249,115,22,0.04)' }} />
                    <Bar dataKey="revenue" radius={[8, 8, 0, 0]} maxBarSize={48}>
                      {stats.chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.revenue === maxRevenue ? 'url(#barGradientMax)' : 'url(#barGradient)'}
                        />
                      ))}
                    </Bar>
                  </RechartsBarChart>
                </ResponsiveContainer>
              ) : (
                <div className="absolute inset-0 grid grid-cols-7 gap-2 items-end px-4 pb-4">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="h-full flex items-end justify-center">
                      <div className="w-full max-w-[28px] rounded-t-md bg-white/[0.04] animate-pulse" style={{ height: `${25 + (i % 4) * 18}%` }} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DataSectionCard>

          <DataSectionCard
            className={`transition-all ${recentBookingFlash ? 'ring-1 ring-orange-500/40' : ''}`}
            icon={
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                <Package className="w-3.5 h-3.5 text-orange-400" />
              </div>
            }
            title="My properties"
            bodyClassName="space-y-2.5 max-h-[400px] overflow-y-auto pr-1"
          >
            {stats.lots.length === 0 ? (
              <EmptyStateCard
                className="border-white/[0.06] bg-white/[0.01]"
                icon={
                  <div className="w-12 h-12 bg-white/[0.04] border border-white/[0.06] rounded-2xl flex items-center justify-center mx-auto text-stone-500">
                    <Building2 className="w-5 h-5" />
                  </div>
                }
                title="No properties yet"
                description="Register your first parking lot to start hosting drivers."
                action={
                  <Button onClick={() => setShowModal(true)} aria-label="Register parking lot" className="rounded-full bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white text-xs font-semibold py-2 px-4 h-9 inline-flex items-center gap-1.5 cursor-pointer shadow-[0_0_16px_-4px_rgba(249,115,22,0.5)]">
                    <Plus className="w-3.5 h-3.5" /> Register lot
                  </Button>
                }
              />
            ) : (
              stats.lots.map(lot => (
                <div
                  key={lot.id}
                  onClick={() => navigate(`/lot/${lot.id}`)}
                  className="group p-3.5 bg-white/[0.02] border border-white/[0.06] rounded-xl hover:border-orange-500/30 transition-all cursor-pointer hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-stone-50 text-sm truncate group-hover:text-orange-300 transition-colors">{lot.name}</h3>
                      <p className="text-xs text-stone-500 truncate mt-0.5">{lot.city}</p>
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border ${
                          lot.status === 'approved'
                            ? 'text-emerald-400 border-emerald-500/20 bg-emerald-500/[0.08]'
                            : lot.status === 'pending'
                            ? 'text-amber-400 border-amber-500/20 bg-amber-500/[0.08]'
                            : 'text-rose-400 border-rose-500/20 bg-rose-500/[0.08]'
                        }`}>
                          {lot.status}
                        </span>
                        <span className="text-xs text-stone-400 font-medium">₹{lot.pricePerHour}/hr</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <div className="text-[10px] font-medium px-2 py-0.5 bg-white/[0.04] border border-white/[0.06] rounded-md text-stone-300">{(lot as any).slots?.length ?? 20} slots</div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-stone-500 group-hover:text-orange-400 transition-colors" />
                    </div>
                  </div>
                </div>
              ))
            )}
          </DataSectionCard>
        </div>

        <DataSectionCard
          title={
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500/20 to-emerald-500/[0.05] border border-emerald-500/20 flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <span>Recent bookings</span>
              <span className={`text-[9px] px-2 py-0.5 rounded-full border font-semibold uppercase tracking-wider ${
                recentBookingFlash
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white border-transparent animate-pulse'
                  : 'bg-emerald-500/[0.08] text-emerald-400 border-emerald-500/20'
              }`}>
                Live
              </span>
              {newBookingsCount > 0 && (
                <span className="text-[9px] px-2 py-0.5 rounded-full bg-orange-500 text-white font-bold animate-pulse">
                  +{newBookingsCount} new
                </span>
              )}
            </div>
          }
          actions={
            <div className="flex items-center gap-3">
              {stats.recentBookings.length > 0 && (
                <>
                  <button
                    onClick={() => {
                      const headers = ['Date', 'Lot', 'Slot', 'Amount', 'Status'];
                      const rows = stats.recentBookings.map((b: any) => [
                        new Date(b.createdAt).toLocaleDateString('en-IN'),
                        b.lot?.name || '',
                        b.slot?.slotNumber || '',
                        b.totalAmount,
                        b.status,
                      ]);
                      const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
                      const blob = new Blob([csv], { type: 'text/csv' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `parkit-revenue-${Date.now()}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="text-xs text-stone-400 hover:text-stone-100 transition-colors font-medium"
                  >
                    Export CSV
                  </button>
                  <button
                    onClick={() => setShowBookingsModal(true)}
                    className="text-xs text-orange-400 hover:text-orange-300 font-semibold transition-colors"
                  >
                    View all
                  </button>
                </>
              )}
            </div>
          }
        >
          {stats.recentBookings.length === 0 ? (
            <div className="text-center py-14 px-4 border border-dashed border-white/[0.08] rounded-2xl bg-white/[0.01] space-y-3">
              <div className="w-12 h-12 bg-white/[0.04] border border-white/[0.06] rounded-2xl flex items-center justify-center mx-auto text-stone-500">
                <Calendar className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-stone-100 text-sm font-semibold">No bookings yet</p>
                <p className="text-stone-500 text-xs max-w-xs mx-auto">
                  When drivers book slots at your properties, reservations will appear here.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {stats.recentBookings.slice(0, 6).map((booking: any, index: number) => (
                <div key={booking.id} className={`flex items-center justify-between p-3.5 rounded-xl bg-white/[0.02] hover:bg-white/[0.04] transition-colors border border-white/[0.06] ${recentBookingFlash && index === 0 ? 'ring-1 ring-orange-500/60 bg-gradient-to-r from-amber-500/[0.06] to-transparent' : ''}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20 flex items-center justify-center text-xs font-mono font-bold text-orange-400">
                      {booking.slot?.slotNumber}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-stone-50">{booking.lot?.name}</div>
                      <div className="text-xs text-stone-500 mt-0.5">
                        {new Date(booking.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    <div>
                      <div className="text-sm font-bold text-stone-50 tabular-nums">₹{booking.totalAmount}</div>
                      <span className={`text-[10px] uppercase font-bold tracking-wider ${
                        booking.status === 'confirmed' ? 'text-emerald-400' :
                        booking.status === 'cancelled' ? 'text-rose-400' : 'text-amber-400'
                      }`}>
                        {booking.status}
                      </span>
                    </div>
                    {booking.status === 'confirmed' && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleCancelBooking(booking.id)}
                          className="text-[10px] h-7 px-2 rounded-md border border-rose-500/20 bg-rose-500/[0.08] text-rose-400 hover:bg-rose-500/15 font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleCompleteBooking(booking.id)}
                          className="text-[10px] h-7 px-2 rounded-md border border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-400 hover:bg-emerald-500/15 font-semibold"
                        >
                          Complete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DataSectionCard>
      </main>
      <AppFooter />

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-lg p-0 border-white/[0.08] bg-[#14110F] text-stone-50 rounded-2xl overflow-hidden">
          <div className="relative px-6 pt-6 pb-4 border-b border-white/[0.06]">
            <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 h-32 w-60 rounded-full bg-orange-500/[0.15] blur-3xl" />
            <div className="relative">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-medium text-orange-400 mb-3">
                <Sparkles className="h-3 w-3" />
                New property
              </div>
              <DialogTitle className="text-xl font-bold text-stone-50 tracking-tight">Add parking lot</DialogTitle>
              <DialogDescription className="text-xs text-stone-500 mt-1">Creates 20 slots automatically. Requires admin approval.</DialogDescription>
            </div>
          </div>

          {lotError && <div className="mx-6 mt-4"><StatusBanner variant="error" message={lotError} /></div>}

          <form onSubmit={handleCreateLot} className="px-6 py-5 space-y-4">
            <div>
              <label className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5 block">Lot name</label>
              <Input
                type="text"
                placeholder="e.g. Downtown Central Parking"
                value={newLot.name}
                onChange={e => setNewLot({ ...newLot, name: e.target.value })}
                className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 placeholder:text-stone-600 rounded-lg h-10 focus:border-orange-500/50"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5 block">Street address</label>
              <Input
                type="text"
                placeholder="e.g. 42 MG Road, Sector 12"
                value={newLot.address}
                onChange={e => setNewLot({ ...newLot, address: e.target.value })}
                className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 placeholder:text-stone-600 rounded-lg h-10 focus:border-orange-500/50"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5 block">City</label>
                <Input
                  type="text"
                  placeholder="e.g. Mumbai"
                  value={newLot.city}
                  onChange={e => setNewLot({ ...newLot, city: e.target.value })}
                  className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 placeholder:text-stone-600 rounded-lg h-10 focus:border-orange-500/50"
                  required
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5 block">Rate (₹/hr)</label>
                <Input
                  type="number"
                  value={newLot.pricePerHour}
                  onChange={e => setNewLot({ ...newLot, pricePerHour: Number(e.target.value) })}
                  className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 placeholder:text-stone-600 rounded-lg h-10 focus:border-orange-500/50"
                  min="10"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5 block">Amenities (comma-separated)</label>
              <Input
                type="text"
                placeholder="CCTV, Security, EV Charging"
                value={newLot.amenities}
                onChange={e => setNewLot({ ...newLot, amenities: e.target.value })}
                className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 placeholder:text-stone-600 rounded-lg h-10 focus:border-orange-500/50"
              />
            </div>

            <div className="flex gap-2 pt-3 border-t border-white/[0.06]">
              <Button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-stone-300 hover:bg-white/[0.05] font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creatingLot}
                className="flex-1 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold cursor-pointer shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)]"
              >
                {creatingLot ? (
                  <><Loader2 className="w-4 h-4 animate-spin mr-1.5" /> Creating…</>
                ) : (
                  <><CheckCircle2 className="w-4 h-4 mr-1.5" /> Create lot</>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={showBookingsModal} onOpenChange={setShowBookingsModal}>
        <DialogContent className="max-w-4xl p-0 border-white/[0.08] bg-[#14110F] text-stone-50 rounded-2xl max-h-[90vh] flex flex-col overflow-hidden">
          <div className="relative px-6 pt-6 pb-4 border-b border-white/[0.06] shrink-0">
            <div className="relative">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-medium text-orange-400 mb-3">
                <Sparkles className="h-3 w-3" />
                All reservations
              </div>
              <DialogTitle className="text-xl font-bold text-stone-50 tracking-tight">All bookings</DialogTitle>
              <DialogDescription className="text-xs text-stone-500 mt-1">All bookings across your registered properties.</DialogDescription>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 px-6 py-4 shrink-0 border-b border-white/[0.06]">
            <Input
              type="text"
              placeholder="Search by lot or slot…"
              className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 placeholder:text-stone-600 rounded-lg h-10 focus:border-orange-500/50 flex-1"
              value={bookingSearch}
              onChange={e => setBookingSearch(e.target.value)}
            />
            <div className="w-full sm:w-44 bg-[#0F0D0B] rounded-lg border border-white/[0.06]">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full h-10 text-stone-200 border-none px-3.5 bg-transparent rounded-lg focus:ring-0 text-sm">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent className="bg-[#14110F] border-white/[0.08] text-stone-50 rounded-lg">
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-full sm:w-44 bg-[#0F0D0B] rounded-lg border border-white/[0.06]">
              <Select value={lotFilter} onValueChange={setLotFilter}>
                <SelectTrigger className="w-full h-10 text-stone-200 border-none px-3.5 bg-transparent rounded-lg focus:ring-0 text-sm">
                  <SelectValue placeholder="All lots" />
                </SelectTrigger>
                <SelectContent className="bg-[#14110F] border-white/[0.08] text-stone-50 rounded-lg max-h-60">
                  <SelectItem value="all">All lots</SelectItem>
                  {(() => {
                    const lotNames = [...new Set((stats?.recentBookings || []).map((b: any) => b.lot?.name).filter(Boolean))] as string[];
                    return lotNames.map(name => (
                      <SelectItem key={name} value={name}>{name}</SelectItem>
                    ));
                  })()}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="overflow-y-auto flex-1 mx-6 mb-4 border border-white/[0.06] rounded-xl bg-[#0A0807]/60">
            {(() => {
              const filteredBookings = (stats?.recentBookings || []).filter((booking: any) => {
                const matchesSearch =
                   (booking.lot?.name || '').toLowerCase().includes(bookingSearch.toLowerCase()) ||
                   (booking.slot?.slotNumber || '').toLowerCase().includes(bookingSearch.toLowerCase());

                const matchesStatus =
                  statusFilter === 'all' || booking.status === statusFilter;

                const matchesLot =
                  lotFilter === 'all' || (booking.lot?.name || '') === lotFilter;

                return matchesSearch && matchesStatus && matchesLot;
              });

              if (filteredBookings.length === 0) {
                return <div className="text-center py-12 text-stone-500 font-medium">No bookings match your filters.</div>;
              }

              return (
                <Table>
                  <TableHeader className="bg-[#0F0D0B] sticky top-0 z-10">
                    <TableRow className="border-b border-white/[0.06] hover:bg-transparent">
                      <TableHead className="px-4 py-3 font-semibold text-stone-500 uppercase tracking-wider text-[10px]">Slot</TableHead>
                      <TableHead className="px-4 py-3 font-semibold text-stone-500 uppercase tracking-wider text-[10px]">Lot</TableHead>
                      <TableHead className="px-4 py-3 font-semibold text-stone-500 uppercase tracking-wider text-[10px]">Date</TableHead>
                      <TableHead className="px-4 py-3 font-semibold text-stone-500 uppercase tracking-wider text-[10px]">Timing</TableHead>
                      <TableHead className="px-4 py-3 font-semibold text-stone-500 uppercase tracking-wider text-[10px] text-right">Amount</TableHead>
                      <TableHead className="px-4 py-3 font-semibold text-stone-500 uppercase tracking-wider text-[10px] text-center">Status</TableHead>
                      <TableHead className="px-4 py-3 font-semibold text-stone-500 uppercase tracking-wider text-[10px] text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-white/[0.04]">
                    {filteredBookings.map((booking: any) => (
                      <TableRow key={booking.id} className="hover:bg-white/[0.02] border-none transition-colors">
                        <TableCell className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 text-orange-400 font-mono font-bold text-xs">
                            {booking.slot?.slotNumber}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3 font-medium text-stone-100 max-w-[150px] sm:max-w-none truncate">{booking.lot?.name}</TableCell>
                        <TableCell className="px-4 py-3 text-stone-400 whitespace-nowrap">
                          {new Date(booking.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </TableCell>
                        <TableCell className="px-4 py-3 text-stone-400 whitespace-nowrap text-xs">
                          {new Date(booking.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} - {new Date(booking.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right font-bold text-stone-50 whitespace-nowrap tabular-nums">₹{booking.totalAmount}</TableCell>
                        <TableCell className="px-4 py-3 text-center whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold capitalize border ${
                            booking.status === 'confirmed' ? 'text-emerald-400 border-emerald-500/20 bg-emerald-500/[0.08]' :
                            booking.status === 'cancelled' ? 'text-rose-400 border-rose-500/20 bg-rose-500/[0.08]' : 'text-amber-400 border-amber-500/20 bg-amber-500/[0.08]'
                          }`}>
                            {booking.status}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-center">
                          {booking.status === 'confirmed' && (
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => handleCancelBooking(booking.id)}
                                className="text-[10px] h-6 px-2 rounded-md border border-rose-500/20 bg-rose-500/[0.08] text-rose-400 hover:bg-rose-500/15 font-semibold"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => {
                                  toast({ title: 'Marked as completed', description: 'Booking completed for this slot.', variant: 'success' });
                                  fetchStats(true);
                                }}
                                className="text-[10px] h-6 px-2 rounded-md border border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-400 hover:bg-emerald-500/15 font-semibold"
                              >
                                Complete
                              </button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              );
            })()}
          </div>

          <div className="px-6 py-4 border-t border-white/[0.06] shrink-0 flex justify-end">
            <Button
              onClick={() => setShowBookingsModal(false)}
              className="rounded-full border border-white/[0.08] bg-white/[0.02] text-stone-200 hover:bg-white/[0.05] font-semibold cursor-pointer"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerDashboard;
