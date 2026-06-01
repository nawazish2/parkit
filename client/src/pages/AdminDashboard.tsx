import React, { useState, useEffect } from 'react';
import {
  Shield, Users, MapPin, DollarSign, CheckCircle2, XCircle,
  Clock, Loader2, TrendingUp, Building2, Search, RefreshCw,
  Download, Mail, CalendarDays, Sparkles, ArrowUpRight,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import AppFooter from '../components/AppFooter';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import KpiCard from '../components/dashboard/KpiCard';
import FilterBar from '../components/dashboard/FilterBar';
import StatusBanner from '../components/dashboard/StatusBanner';
import EmptyStateCard from '../components/dashboard/EmptyStateCard';
import DataSectionCard from '../components/dashboard/DataSectionCard';
import api from '../api/axios';
import type { ParkingLot, User } from '../types';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import {
  Tabs,
  TabsTrigger,
  TabsContent,
} from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface AdminStats {
  totalUsers: number;
  totalLots: number;
  totalRevenue: number;
  pendingLots: ParkingLot[];
}

const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'lots' | 'users'>('lots');
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [lotSearch, setLotSearch] = useState('');
  const [lotFilter, setLotFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const { toast } = useToast();

  const fetchData = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    setFeedback('');
    try {
      const [statsRes, lotsRes, usersRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/lots'),
        api.get('/admin/users'),
      ]);
      setStats(statsRes.data);
      setLots(lotsRes.data);
      setUsers(usersRes.data);
      if (silent) {
        setFeedback('Dashboard refreshed.');
        toast({ title: 'Dashboard refreshed', description: 'Admin data is up to date.', variant: 'success' });
      }
    } catch (err) {
      console.error('Failed to fetch admin data', err);
      setError('Failed to load dashboard data. Please refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdateStatus = async (lotId: number, status: 'approved' | 'rejected') => {
    setUpdatingId(lotId);
    setFeedback('');
    try {
      await api.put(`/admin/lots/${lotId}/status`, { status });
      await fetchData(true);
      setFeedback(`Lot ${status} successfully.`);
      toast({ title: `Lot ${status}`, description: 'Property status updated.', variant: 'success' });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update lot status');
      toast({ title: 'Update failed', description: err.response?.data?.message || 'Failed to update lot status', variant: 'error' });
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredUsers = users.filter(u =>
    u.name?.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredLots = lots.filter(lot => {
    const matchesFilter = lotFilter === 'all' || lot.status === lotFilter;
    const matchesSearch = lot.name?.toLowerCase().includes(lotSearch.toLowerCase()) ||
      lot.city?.toLowerCase().includes(lotSearch.toLowerCase()) ||
      lot.address?.toLowerCase().includes(lotSearch.toLowerCase()) ||
      lot.owner?.name?.toLowerCase().includes(lotSearch.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col">
        <Navbar />
        <div className="flex-1 max-w-7xl mx-auto w-full px-5 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
            ))}
          </div>
          <div className="h-12 rounded-full border border-white/[0.06] bg-[#14110F] animate-pulse" />
          <div className="h-72 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
        </div>
      </div>
    );
  }

  const pendingCount = stats?.pendingLots?.length ?? 0;
  const totalLots = stats?.totalLots ?? lots.length;
  const totalUsers = stats?.totalUsers ?? users.length;
  const totalRevenue = stats?.totalRevenue ?? 0;

  const driverCount = users.filter(u => u.role === 'driver').length;
  const ownerCount = users.filter(u => u.role === 'owner').length;
  const adminCount = users.filter(u => u.role === 'admin').length;

  const statCards = [
    {
      label: 'Platform revenue',
      value: `₹${totalRevenue.toLocaleString('en-IN')}`,
      icon: <DollarSign className="w-5 h-5" />,
      iconBg: 'bg-emerald-500/[0.08] border-emerald-500/20 text-emerald-400',
      valueClassName: 'text-stone-50',
      subtext: 'Cumulative booking revenue',
    },
    {
      label: 'Total users',
      value: totalUsers,
      icon: <Users className="w-5 h-5" />,
      iconBg: 'bg-gradient-to-br from-amber-500/15 to-orange-500/10 border-orange-500/20 text-orange-400',
      valueClassName: 'text-stone-50',
      subtext: `${driverCount} drivers · ${ownerCount} owners`,
      onClick: () => setActiveTab('users'),
    },
    {
      label: 'Properties',
      value: totalLots,
      icon: <Building2 className="w-5 h-5" />,
      iconBg: 'bg-gradient-to-br from-amber-500/15 to-orange-500/10 border-orange-500/20 text-orange-400',
      valueClassName: 'text-stone-50',
      subtext: 'Across all owners',
      onClick: () => {
        setActiveTab('lots');
        setLotFilter('all');
      },
    },
    {
      label: 'Pending approvals',
      value: pendingCount,
      icon: <Clock className="w-5 h-5" />,
      iconBg: pendingCount > 0
        ? 'bg-gradient-to-br from-amber-500/15 to-orange-500/10 border-orange-500/20 text-orange-400'
        : 'bg-white/[0.03] border-white/[0.06] text-stone-500',
      valueClassName: pendingCount > 0 ? 'text-orange-400' : 'text-stone-400',
      subtext: pendingCount > 0 ? 'Requires attention' : 'All reviewed',
      onClick: () => {
        setActiveTab('lots');
        setLotFilter('pending');
      },
      pulse: pendingCount > 0,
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
              <Shield className="w-5 h-5 text-orange-400" strokeWidth={1.8} />
            </div>
          }
          title="Admin panel"
          description="Platform oversight for approvals, property moderation, and user governance."
          statusText="Mobile-friendly review and moderation tools"
          statusDotClassName="bg-orange-500 animate-pulseGlow"
          badges={[
            { label: 'Approval queue', className: 'bg-orange-500/[0.08] text-orange-400 border-orange-500/20' },
            { label: 'Property governance', className: 'bg-white/[0.04] text-stone-300 border-white/[0.06]' },
            { label: 'User directory', className: 'bg-emerald-500/[0.08] text-emerald-400 border-emerald-500/20' },
          ]}
          actions={
            <>
              <Button
                variant="outline"
                onClick={() => fetchData(true)}
                disabled={refreshing}
                aria-label="Refresh admin dashboard"
                className="rounded-full border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] text-stone-200 font-semibold"
              >
                <RefreshCw className={`w-4 h-4 mr-1.5 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const headers = ['Name', 'City', 'Owner', 'Status', 'Rate'];
                  const rows = filteredLots.map((l) => [
                    l.name,
                    l.city,
                    l.owner?.name || '',
                    l.status,
                    l.pricePerHour,
                  ]);
                  const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
                  const blob = new Blob([csv], { type: 'text/csv' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `parkit-lots-${Date.now()}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                  toast({ title: 'CSV exported', description: 'Property data downloaded.', variant: 'success' });
                }}
                className="rounded-full text-xs border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] text-stone-200 font-semibold"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Export CSV
              </Button>
              <label className="flex items-center gap-1.5 text-xs text-stone-400 cursor-pointer select-none px-2">
                <input
                  type="checkbox"
                  onChange={(e) => {
                    if (e.target.checked) {
                      const id = window.setInterval(() => fetchData(true), 30000);
                      (window as any).__adminAutoRefresh = id;
                    } else {
                      const id = (window as any).__adminAutoRefresh;
                      if (id) window.clearInterval(id);
                    }
                  }}
                  className="accent-orange-500"
                />
                Auto 30s
              </label>
            </>
          }
        />

        {error && <StatusBanner variant="error" message={error} />}
        {feedback && !error && <StatusBanner variant="success" message={feedback} />}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {statCards.map((card) => (
            <KpiCard
              key={card.label}
              label={card.label}
              value={card.value}
              icon={card.icon}
              iconClassName={card.iconBg}
              valueClassName={card.valueClassName}
              subtext={card.subtext}
              onClick={card.onClick}
              pulse={card.pulse}
            />
          ))}
        </div>

        {pendingCount > 0 && (
          <Card className="relative overflow-hidden rounded-2xl border border-orange-500/20 bg-gradient-to-br from-orange-500/[0.08] to-amber-500/[0.04] p-5">
            <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-orange-500/[0.08] blur-3xl" />
            <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-orange-400" strokeWidth={1.8} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-stone-50 tracking-tight">
                    {pendingCount} property request{pendingCount > 1 ? 's' : ''} awaiting review
                  </h4>
                  <p className="text-xs text-stone-400 mt-0.5 leading-relaxed">
                    Review and approve or reject submissions to keep the marketplace healthy.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => {
                  setActiveTab('lots');
                  setLotFilter('pending');
                }}
                className="rounded-full bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)] shrink-0"
              >
                Review queue
                <ArrowUpRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </Card>
        )}

        <Tabs value={activeTab} onValueChange={(val: any) => setActiveTab(val)} className="w-full">
          <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-[#14110F] p-1 mb-5">
            <TabsTrigger
              value="lots"
              className="px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-all text-stone-400 hover:text-stone-200 data-[state=active]:bg-gradient-to-b data-[state=active]:from-amber-500 data-[state=active]:to-orange-600 data-[state=active]:text-white data-[state=active]:shadow-[0_0_18px_-6px_rgba(249,115,22,0.6)]"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Properties</span>
              <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.08] text-stone-300 group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white">
                {lots.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="users"
              className="px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-all text-stone-400 hover:text-stone-200 data-[state=active]:bg-gradient-to-b data-[state=active]:from-amber-500 data-[state=active]:to-orange-600 data-[state=active]:text-white data-[state=active]:shadow-[0_0_18px_-6px_rgba(249,115,22,0.6)]"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Users</span>
              <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.08] text-stone-300 group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white">
                {users.length}
              </span>
            </TabsTrigger>
          </div>

          <TabsContent value="lots" className="space-y-4">
            <DataSectionCard
              title="Property moderation"
              description="Review, approve, and moderate submitted parking lots."
              icon={
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                  <MapPin className="w-3.5 h-3.5 text-orange-400" strokeWidth={2} />
                </div>
              }
              className="p-5"
              bodyClassName="space-y-4"
            >
              <FilterBar
                left={
                  <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-[#0A0807] p-1 w-full sm:w-fit overflow-x-auto">
                    {(['all', 'pending', 'approved', 'rejected'] as const).map((filter) => {
                      const count = filter === 'all'
                        ? lots.length
                        : lots.filter(l => l.status === filter).length;
                      const isActive = lotFilter === filter;
                      const palette = filter === 'pending'
                        ? 'data-[active=true]:bg-orange-500/15 data-[active=true]:text-orange-300 data-[active=true]:border-orange-500/30'
                        : filter === 'approved'
                          ? 'data-[active=true]:bg-emerald-500/15 data-[active=true]:text-emerald-300 data-[active=true]:border-emerald-500/30'
                          : filter === 'rejected'
                            ? 'data-[active=true]:bg-rose-500/15 data-[active=true]:text-rose-300 data-[active=true]:border-rose-500/30'
                            : 'data-[active=true]:bg-white/[0.06] data-[active=true]:text-stone-100 data-[active=true]:border-white/[0.1]';
                      return (
                        <button
                          key={filter}
                          onClick={() => setLotFilter(filter)}
                          data-active={isActive}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize border transition-colors h-auto whitespace-nowrap text-stone-400 hover:text-stone-200 border-transparent ${palette}`}
                        >
                          {filter}
                          <span className="ml-1 text-[10px] opacity-80 tabular-nums">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                }
                right={
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
                    <Input
                      type="text"
                      placeholder="Search properties..."
                      className="pl-10 text-sm py-2 bg-[#0A0807] border-white/[0.08] focus:border-orange-500/50 rounded-full"
                      value={lotSearch}
                      onChange={e => setLotSearch(e.target.value)}
                    />
                  </div>
                }
              />

              {filteredLots.length === 0 ? (
                <EmptyStateCard
                  icon={<Building2 className="w-10 h-10 mx-auto opacity-30 text-orange-400" />}
                  title="No properties found."
                />
              ) : (
                <div className="space-y-3">
                  {filteredLots.map((lot) => (
                    <Card
                      key={lot.id}
                      className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-5 hover:border-orange-500/30 transition-colors"
                    >
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
                      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-[2px] bg-transparent group-hover:bg-gradient-to-b group-hover:from-amber-500 group-hover:to-orange-600 transition-colors" />

                      <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-bold text-stone-50 leading-tight tracking-tight">{lot.name}</h3>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide border ${
                              lot.status === 'approved'
                                ? 'text-emerald-400 border-emerald-500/25 bg-emerald-500/10'
                                : lot.status === 'pending'
                                  ? 'text-orange-400 border-orange-500/25 bg-orange-500/10'
                                  : 'text-rose-400 border-rose-500/25 bg-rose-500/10'
                            }`}>
                              {lot.status}
                            </span>
                          </div>
                          <p className="text-xs text-stone-400 flex items-start gap-1.5 leading-relaxed">
                            <MapPin className="w-3.5 h-3.5 text-orange-400 mt-0.5 shrink-0" />
                            <span>{lot.address}, {lot.city}</span>
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400 bg-white/[0.02] w-full sm:w-fit px-3 py-1.5 rounded-full border border-white/[0.06] mt-2">
                            <span className="font-semibold text-stone-500 uppercase tracking-wider text-[10px]">Owner</span>
                            <span className="text-stone-200 font-medium truncate max-w-[14rem]">{lot.owner?.name || 'Unknown'}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 border-t sm:border-t-0 pt-4 sm:pt-0 border-white/[0.06] w-full sm:w-auto">
                          <div className="text-left sm:text-right">
                            <div className="text-[10px] text-stone-500 uppercase tracking-wider font-semibold">Rate</div>
                            <div className="text-xl font-bold text-stone-50 tabular-nums">₹{lot.pricePerHour}<span className="text-xs text-stone-500 font-normal">/hr</span></div>
                          </div>

                          {lot.status === 'pending' ? (
                            <div className="flex items-center gap-2 sm:w-auto w-full justify-end flex-wrap">
                              <Button
                                id={`approve-lot-${lot.id}`}
                                onClick={() => handleUpdateStatus(lot.id, 'approved')}
                                disabled={updatingId === lot.id}
                                aria-label={`Approve parking lot ${lot.name}`}
                                className="rounded-full bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-semibold text-sm shadow-[0_0_18px_-6px_rgba(16,185,129,0.6)]"
                              >
                                {updatingId === lot.id
                                  ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                                  : <CheckCircle2 className="w-4 h-4 mr-1.5" />
                                }
                                Approve
                              </Button>
                              <Button
                                id={`reject-lot-${lot.id}`}
                                onClick={() => handleUpdateStatus(lot.id, 'rejected')}
                                disabled={updatingId === lot.id}
                                aria-label={`Reject parking lot ${lot.name}`}
                                variant="outline"
                                className="rounded-full border-rose-500/25 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 hover:border-rose-500/40 font-semibold text-sm"
                              >
                                <XCircle className="w-4 h-4 mr-1.5" /> Reject
                              </Button>
                            </div>
                          ) : (
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                              lot.status === 'approved'
                                ? 'bg-emerald-500/[0.08] border-emerald-500/20 text-emerald-400'
                                : 'bg-rose-500/[0.08] border-rose-500/20 text-rose-400'
                            }`}>
                              <TrendingUp className="w-4 h-4" strokeWidth={1.8} />
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </DataSectionCard>
          </TabsContent>

          <TabsContent value="users" className="space-y-4">
            <DataSectionCard
              title="User directory"
              description="Search and review platform users by role and signup date."
              icon={
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                  <Users className="w-3.5 h-3.5 text-orange-400" strokeWidth={2} />
                </div>
              }
              className="p-5"
              bodyClassName="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
                  <Input
                    type="text"
                    placeholder="Search users by name or email..."
                    className="pl-10 text-sm py-2 bg-[#0A0807] border-white/[0.08] focus:border-orange-500/50 rounded-full"
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-stone-400">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/[0.08] border border-emerald-500/20 text-emerald-400 font-semibold">
                    <Users className="w-3 h-3" /> {driverCount} drivers
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-500/[0.08] border border-orange-500/20 text-orange-400 font-semibold">
                    <Building2 className="w-3 h-3" /> {ownerCount} owners
                  </span>
                  {adminCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.06] text-stone-300 font-semibold">
                      <Shield className="w-3 h-3" /> {adminCount} admins
                    </span>
                  )}
                </div>
              </div>

              <Card className="overflow-hidden border-white/[0.06] bg-[#14110F] hidden md:block rounded-2xl">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-white/[0.06] hover:bg-transparent">
                        <TableHead className="p-4 pl-6 font-bold text-stone-500 text-[10px] uppercase tracking-wider">ID</TableHead>
                        <TableHead className="p-4 font-bold text-stone-500 text-[10px] uppercase tracking-wider">User</TableHead>
                        <TableHead className="p-4 font-bold text-stone-500 text-[10px] uppercase tracking-wider">Email</TableHead>
                        <TableHead className="p-4 font-bold text-stone-500 text-[10px] uppercase tracking-wider">Role</TableHead>
                        <TableHead className="p-4 pr-6 font-bold text-stone-500 text-[10px] uppercase tracking-wider">Joined</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-white/[0.04]">
                      {filteredUsers.map(u => {
                        const rolePalette = u.role === 'admin'
                          ? 'text-stone-100 border-white/[0.1] bg-white/[0.05]'
                          : u.role === 'owner'
                            ? 'text-orange-400 border-orange-500/25 bg-orange-500/10'
                            : 'text-emerald-400 border-emerald-500/25 bg-emerald-500/10';
                        const avatarPalette = u.role === 'admin'
                          ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white'
                          : u.role === 'owner'
                            ? 'bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 text-orange-400'
                            : 'bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/20 text-emerald-400';
                        return (
                          <TableRow key={u.id} className="hover:bg-white/[0.02] border-none transition-colors group">
                            <TableCell className="p-4 pl-6 font-mono text-orange-400 font-bold text-xs tabular-nums">#{u.id}</TableCell>
                            <TableCell className="p-4">
                              <div className="flex items-center gap-2.5">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${avatarPalette}`}>
                                  {(u.name ? u.name[0] : 'U').toUpperCase()}
                                </div>
                                <span className="font-semibold text-stone-100 group-hover:text-orange-400 transition-colors">{u.name || 'Unnamed'}</span>
                              </div>
                            </TableCell>
                            <TableCell className="p-4 text-stone-400">
                              <span className="inline-flex items-center gap-1.5">
                                <Mail className="w-3 h-3 text-stone-500" />
                                {u.email}
                              </span>
                            </TableCell>
                            <TableCell className="p-4">
                              <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide border ${rolePalette}`}>
                                {u.role === 'admin' && <Shield className="w-2.5 h-2.5" />}
                                {u.role === 'owner' && <Building2 className="w-2.5 h-2.5" />}
                                {u.role === 'driver' && <Users className="w-2.5 h-2.5" />}
                                {u.role}
                              </span>
                            </TableCell>
                            <TableCell className="p-4 pr-6 text-stone-500 text-xs">
                              <span className="inline-flex items-center gap-1.5">
                                <CalendarDays className="w-3 h-3" />
                                {new Date((u as any).createdAt).toLocaleDateString('en-IN', {
                                  day: 'numeric', month: 'short', year: 'numeric',
                                })}
                              </span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {filteredUsers.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5} className="p-10 text-center text-stone-500 font-medium">
                            No users match your search.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </Card>

              <div className="space-y-3 md:hidden">
                {filteredUsers.map(u => {
                  const rolePalette = u.role === 'admin'
                    ? 'text-stone-100 border-white/[0.1] bg-white/[0.05]'
                    : u.role === 'owner'
                      ? 'text-orange-400 border-orange-500/25 bg-orange-500/10'
                      : 'text-emerald-400 border-emerald-500/25 bg-emerald-500/10';
                  const avatarPalette = u.role === 'admin'
                    ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white'
                    : u.role === 'owner'
                      ? 'bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 text-orange-400'
                      : 'bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/20 text-emerald-400';
                  return (
                    <Card key={u.id} className="p-4 bg-[#14110F] border-white/[0.06] rounded-2xl space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${avatarPalette}`}>
                              {(u.name ? u.name[0] : 'U').toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-stone-100 truncate">{u.name || 'Unnamed'}</div>
                              <div className="text-xs text-stone-500 truncate inline-flex items-center gap-1">
                                <Mail className="w-2.5 h-2.5" /> {u.email}
                              </div>
                            </div>
                          </div>
                        </div>
                        <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide border shrink-0 ${rolePalette}`}>
                          {u.role}
                        </span>
                      </div>
                      <div className="text-xs text-stone-500 inline-flex items-center gap-1.5 pt-2 border-t border-white/[0.04]">
                        <CalendarDays className="w-3 h-3" />
                        Joined {new Date((u as any).createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </div>
                    </Card>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <Card className="p-10 text-center text-stone-500 space-y-2 border-white/[0.06] bg-[#14110F] rounded-2xl">
                    <p className="font-medium text-stone-400">No users match your search.</p>
                  </Card>
                )}
              </div>
            </DataSectionCard>
          </TabsContent>
        </Tabs>
      </main>
      <AppFooter />
    </div>
  );
};

export default AdminDashboard;
