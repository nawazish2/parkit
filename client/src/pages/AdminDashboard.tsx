import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import type { AdminStats, PaginatedResponse, ParkingLot } from '../types';

const AdminDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [lotPage, setLotPage] = useState(1);
  const [lotStatusFilter, setLotStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => (await api.get<AdminStats>('/admin/stats')).data,
  });

  const { data: lotsData } = useQuery({
    queryKey: ['admin-lots', lotPage, lotStatusFilter],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<ParkingLot>>('/admin/lots', {
          params: { page: lotPage, limit: 12, status: lotStatusFilter },
        })
      ).data,
  });

  const handleDecision = async (lotId: number, status: 'approved' | 'rejected') => {
    setBusyId(lotId);
    setNotice('');
    try {
      await api.put(`/admin/lots/${lotId}/status`, { status });
      setNotice(`Garage #${lotId} marked ${status.toUpperCase()}.`);
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      queryClient.invalidateQueries({ queryKey: ['admin-lots'] });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-[#0A0B0D] flex flex-col lg:flex-row relative">
      <div className="grain-overlay" aria-hidden="true" />
      <aside className="lg:w-[260px] shrink-0 bg-[#0A0B0D] text-[#FAF9F6] p-6 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-white/[0.08]">
        <div className="flex flex-col gap-8">
          <Link to="/" className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#E5A910] flex items-center justify-center font-bold text-sm text-[#0A0B0D]">
              P
            </span>
            <div>
              <div className="font-bold text-sm tracking-[-0.02em] leading-none">ParkIt</div>
              <div className="font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[#828690] mt-1">
                Admin Governance
              </div>
            </div>
          </Link>

          <nav className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto">
            <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.1] text-white text-xs font-semibold flex items-center justify-between shrink-0 ring-1 ring-white/10">
              <span>Approval queue</span>
              <span className="px-2 py-0.5 rounded-full bg-[#E5A910] text-[#0A0B0D] font-mono-tech text-[10px] font-bold">
                {String(stats?.pendingCount ?? 0).padStart(2, '0')}
              </span>
            </div>
            <Link
              to="/search"
              className="px-3.5 py-2.5 rounded-xl text-[#9A9FA8] hover:text-white hover:bg-white/[0.05] text-xs font-medium shrink-0 spring-transition"
            >
              Live public map
            </Link>
            <Link
              to="/owner"
              className="px-3.5 py-2.5 rounded-xl text-[#9A9FA8] hover:text-white hover:bg-white/[0.05] text-xs font-medium shrink-0 spring-transition"
            >
              Owner terminal
            </Link>
          </nav>
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.05] ring-1 ring-white/[0.08]">
          <div>
            <div className="font-semibold text-xs">{user?.name}</div>
            <div className="font-mono-tech text-[10px] text-[#828690]">Super admin</div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="w-8 h-8 rounded-full bg-white/[0.06] flex items-center justify-center text-[#A1A6B2] hover:text-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 md:p-10 flex flex-col gap-7 max-w-[1360px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#828690]">
              Verify GPS · Approve garages · Audit conversion
            </span>
            <h1 className="text-[32px] md:text-[38px] font-semibold tracking-[-0.035em] mt-1">
              Platform{' '}
              <span className="font-editorial italic font-normal text-[#555861]">governance.</span>
            </h1>
          </div>
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.08] font-mono-tech text-[10px] font-medium text-[#0A6E4E]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9468]" />
            DB ok · Rate limits · HMAC enforced
          </span>
        </div>

        {notice && (
          <div className="px-4 py-3 rounded-2xl bg-[#E6F7F0] ring-1 ring-[#0D9468]/25 font-mono-tech text-xs text-[#0A6E4E]">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              label: 'Gross booking volume',
              value: `₹${(stats?.totalRevenue ?? 0).toLocaleString('en-IN')}`,
              sub: 'Confirmed + completed',
              accent: 'text-[#0D9468]',
            },
            {
              label: 'Network garages',
              value: `${stats?.approvedLots ?? 0} live`,
              sub: `${stats?.pendingCount ?? 0} awaiting review`,
              accent: 'text-[#D97706]',
            },
            {
              label: 'Registered accounts',
              value: String(stats?.totalUsers ?? 0),
              sub: `${stats?.driverCount ?? 0} drivers · ${stats?.ownerCount ?? 0} owners`,
              accent: 'text-[#6A6E78]',
            },
            {
              label: 'Hold conversion',
              value: `${stats?.holdConversionRate ?? 100}%`,
              sub: `${stats?.expiredHolds ?? 0} expired on 5m TTL`,
              accent: 'text-[#6A6E78]',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="p-6 rounded-3xl bg-white ring-1 ring-[#0A0B0D]/[0.07] shadow-[0_14px_34px_-24px_rgba(10,11,13,0.16)]"
            >
              <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#828690]">
                {kpi.label}
              </div>
              <div className="text-[32px] font-semibold tracking-[-0.04em] leading-none mt-3">
                {kpi.value}
              </div>
              <div className={`font-mono-tech text-[10px] mt-3 ${kpi.accent}`}>{kpi.sub}</div>
            </div>
          ))}
        </div>

        {stats && stats.pendingLots.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {stats.pendingLots.map((lot) => (
              <div key={lot.id} className="bezel-light">
                <div className="bezel-light-core p-6 flex flex-col gap-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-lg tracking-[-0.02em]">{lot.name}</div>
                      <div className="font-mono-tech text-[11px] text-[#6A6E78] mt-0.5">
                        {lot.address}, {lot.city} · Owner: {lot.owner?.name || 'Owner'}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] ring-1 ring-[#D97706]/25 font-mono-tech text-[10px] font-semibold text-[#92400E]">
                      Pending
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/[0.06]">
                    <div>
                      <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[#828690]">
                        GPS coords
                      </div>
                      <div className="font-mono-tech text-xs font-semibold mt-0.5">
                        {lot.latitude.toFixed(3)}, {lot.longitude.toFixed(3)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[#828690]">
                        Capacity
                      </div>
                      <div className="font-mono-tech text-xs font-semibold mt-0.5">
                        {lot.totalSlots ?? 20} bays
                      </div>
                    </div>
                    <div>
                      <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[#828690]">
                        Tariff
                      </div>
                      <div className="font-mono-tech text-xs font-semibold mt-0.5">
                        ₹{lot.pricePerHour}/hr
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      disabled={busyId === lot.id}
                      onClick={() => handleDecision(lot.id, 'approved')}
                      className="flex-1 py-2.5 rounded-full bg-[#0A0B0D] hover:bg-[#1A1C22] text-[#FAF9F6] font-semibold text-xs cursor-pointer spring-transition"
                    >
                      Approve &amp; publish
                    </button>
                    <button
                      type="button"
                      disabled={busyId === lot.id}
                      onClick={() => handleDecision(lot.id, 'rejected')}
                      className="px-5 py-2.5 rounded-full bg-[#FEE2E2]/80 ring-1 ring-[#DC2626]/25 text-[#B91C1C] font-semibold text-xs cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}

        <section className="bezel-light">
          <div className="bezel-light-core overflow-hidden">
            <div className="px-6 py-4 bg-[#0A0B0D] text-white flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono-tech text-[11px] font-medium tracking-[0.06em]">
                Network properties directory ({lotsData?.pagination.total ?? 0})
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={lotStatusFilter}
                  onChange={(e) => {
                    setLotStatusFilter(e.target.value);
                    setLotPage(1);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/[0.08] ring-1 ring-white/12 font-mono-tech text-[10px] focus:outline-none"
                >
                  <option value="all">All</option>
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                  <option value="rejected">Rejected</option>
                </select>
                <button
                  type="button"
                  disabled={lotPage <= 1}
                  onClick={() => setLotPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-full bg-white/[0.08] font-mono-tech text-[10px] disabled:opacity-35 cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={lotPage >= (lotsData?.pagination.totalPages || 1)}
                  onClick={() => setLotPage((p) => p + 1)}
                  className="w-7 h-7 rounded-full bg-white/[0.08] font-mono-tech text-[10px] disabled:opacity-35 cursor-pointer"
                >
                  →
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#0A0B0D]/[0.07] font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#828690]">
                    <th className="py-3 px-6">Garage</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">City</th>
                    <th className="py-3 px-4">Bays</th>
                    <th className="py-3 px-4">Tariff</th>
                    <th className="py-3 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0A0B0D]/[0.06] text-sm">
                  {(lotsData?.items || []).map((lot) => (
                    <tr key={lot.id} className="hover:bg-[#FAF9F6]/70">
                      <td className="py-3.5 px-6 font-semibold text-xs">
                        {lot.code} · {lot.name}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#555861]">
                        {lot.owner?.name || 'Owner'}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tech text-xs text-[#555861]">
                        {lot.city}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tech text-xs font-semibold">
                        {lot.totalSlots ?? 20}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tech text-xs font-semibold">
                        ₹{lot.pricePerHour}/hr
                      </td>
                      <td className="py-3.5 px-6">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full ring-1 font-mono-tech text-[10px] font-medium capitalize ${
                            lot.status === 'approved'
                              ? 'bg-[#E6F7F0] text-[#0A6E4E] ring-[#0D9468]/20'
                              : lot.status === 'pending'
                              ? 'bg-[#FEF3C7] text-[#92400E] ring-[#D97706]/25'
                              : 'bg-[#FEE2E2] text-[#B91C1C] ring-[#DC2626]/25'
                          }`}
                        >
                          {lot.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default AdminDashboard;
