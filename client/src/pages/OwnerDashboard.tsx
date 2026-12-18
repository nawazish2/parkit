import React, { Suspense, lazy, useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Camera, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLotSocket } from '../hooks/useLotSocket';
import { StatusPill } from '../components/StatusPill';
import api from '../api/axios';
import type { GatePassInspection, OwnerStats } from '../types';
import { formatShortTime } from '../utils/time';
import { getApiErrorMessage } from '../utils/errors';

const CameraQrScanner = lazy(() => import('../components/CameraQrScanner'));

const OwnerDashboard: React.FC = () => {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Gate QR Verifier state
  const [qrInput, setQrInput] = useState('');
  const [scannedPass, setScannedPass] = useState<GatePassInspection | null>(null);
  const [gateBusy, setGateBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  // Register Lot Modal state
  const [showCreateLot, setShowCreateLot] = useState(false);
  const [lotForm, setLotForm] = useState({
    name: '',
    address: '',
    city: 'Delhi',
    latitude: '28.6315',
    longitude: '77.2167',
    pricePerHour: '60',
    capacity: '20',
    amenities: 'EV 22kW, Covered Roof, 24/7 CCTV',
  });
  const [creatingLot, setCreatingLot] = useState(false);

  const { data: stats, isLoading } = useQuery({
    queryKey: ['owner-stats', page, statusFilter],
    queryFn: async () =>
      (
        await api.get<OwnerStats>('/owner/stats', {
          params: { page, limit: 10, status: statusFilter },
        })
      ).data,
  });

  const lotIds = useMemo(() => (stats?.lots || []).map((l) => l.id), [stats?.lots]);

  const handleRealtimeRefresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['owner-stats'] });
  }, [queryClient]);

  const { isConnected } = useLotSocket({
    lotIds,
    token,
    joinOwnerRoom: true,
    onBayUpdate: handleRealtimeRefresh,
    onOwnerEvent: (ev, payload) => {
      setNotice(`LIVE EVENT (${ev}): Bay ${payload.slotNumber || ''} updated.`);
      handleRealtimeRefresh();
    },
  });

  const handleCompleteBooking = async (bookingId: number) => {
    setError('');
    try {
      await api.put(`/bookings/${bookingId}/complete`);
      setNotice(`Booking #${bookingId} marked COMPLETED — revenue preserved and bay released.`);
      handleRealtimeRefresh();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to complete booking'));
    }
  };

  const handleCancelBooking = async (bookingId: number) => {
    setError('');
    try {
      await api.put(`/bookings/${bookingId}/cancel`);
      setNotice(`Booking #${bookingId} cancelled and bay released.`);
      handleRealtimeRefresh();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to cancel booking'));
    }
  };

  const handleVerifyQr = async (tokenOverride?: string) => {
    const val = (tokenOverride ?? qrInput).trim();
    if (!val) return;
    setGateBusy(true);
    setError('');
    try {
      const res = await api.post<GatePassInspection>('/gate/verify', { qrToken: val });
      setScannedPass(res.data);
      setQrInput(val);
    } catch (err: unknown) {
      setScannedPass(null);
      setError(getApiErrorMessage(err, 'Invalid QR pass signature'));
    } finally {
      setGateBusy(false);
    }
  };

  const handleGateAction = async (action: 'check-in' | 'check-out') => {
    if (!qrInput.trim()) return;
    setGateBusy(true);
    setError('');
    try {
      const res = await api.post(`/gate/${action}`, { qrToken: qrInput.trim() });
      setScannedPass(res.data.pass);
      setNotice(res.data.message);
      handleRealtimeRefresh();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, `Gate ${action} failed`));
    } finally {
      setGateBusy(false);
    }
  };

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingLot(true);
    setError('');
    try {
      await api.post('/lots', {
        name: lotForm.name,
        address: lotForm.address,
        city: lotForm.city,
        latitude: Number(lotForm.latitude),
        longitude: Number(lotForm.longitude),
        pricePerHour: Number(lotForm.pricePerHour),
        capacity: Number(lotForm.capacity),
        amenities: lotForm.amenities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        photos: ['/images/hero-garage.jpg'],
      });
      setShowCreateLot(false);
      setLotForm({
        name: '',
        address: '',
        city: 'Delhi',
        latitude: '28.6315',
        longitude: '77.2167',
        pricePerHour: '60',
        capacity: '20',
        amenities: 'EV 22kW, Covered Roof, 24/7 CCTV',
      });
      setNotice('New garage submitted to Admin Verification Queue.');
      handleRealtimeRefresh();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to register lot'));
    } finally {
      setCreatingLot(false);
    }
  };

  const formatDwell = (mins: number) => {
    if (!mins) return '0H 00M';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}H ${String(m).padStart(2, '0')}M`;
  };

  const sampleActiveBooking = stats?.recentBookings.items.find(
    (b) => b.qrToken && (b.status === 'CHECKED_IN' || b.status === 'CONFIRMED')
  );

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
                Owner Terminal
              </div>
            </div>
          </Link>

          <nav className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto">
            <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.1] text-white text-xs font-semibold flex items-center justify-between shrink-0 ring-1 ring-white/10">
              <span>Overview</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5A910]" />
            </div>
            <Link
              to="/search"
              className="px-3.5 py-2.5 rounded-xl text-[#9A9FA8] hover:text-white hover:bg-white/[0.05] text-xs font-medium shrink-0 spring-transition"
            >
              Public map view
            </Link>
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="px-3.5 py-2.5 rounded-xl text-[#9A9FA8] hover:text-white hover:bg-white/[0.05] text-xs font-medium shrink-0 spring-transition"
              >
                Admin governance
              </Link>
            )}
          </nav>

          {stats && stats.lots.length > 0 && (
            <div className="hidden lg:flex flex-col gap-2.5">
              <div className="font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[#6A6E78] px-1">
                Your floor plans ({stats.lots.length})
              </div>
              <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                {stats.lots.slice(0, 6).map((lot) => (
                  <Link
                    key={lot.id}
                    to={`/lot/${lot.id}`}
                    className="px-3 py-2 rounded-xl bg-white/[0.04] ring-1 ring-white/[0.07] hover:ring-[#E5A910]/50 flex items-center justify-between gap-2 spring-transition"
                  >
                    <span className="text-xs font-medium truncate text-white/90">{lot.name}</span>
                    <span className="font-mono-tech text-[10px] text-[#E5A910] shrink-0">
                      {lot.code}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.05] ring-1 ring-white/[0.08]">
          <div>
            <div className="font-semibold text-xs">{user?.name}</div>
            <div className="font-mono-tech text-[10px] text-[#828690]">
              {stats?.lots.length || 0} properties
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="w-8 h-8 rounded-full bg-white/[0.06] flex items-center justify-center text-[#A1A6B2] hover:text-white cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 md:p-10 flex flex-col gap-7 overflow-x-hidden max-w-[1360px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#828690]">
              Live occupancy · HMAC gate check-ins · SQL revenue
            </span>
            <h1 className="text-[32px] md:text-[38px] font-semibold tracking-[-0.035em] mt-1">
              Operations{' '}
              <span className="font-editorial italic font-normal text-[#555861]">terminal.</span>
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.08] font-mono-tech text-[10px] font-medium text-[#0A6E4E]">
              <span
                className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-[#0D9468]' : 'bg-[#D97706]'}`}
              />
              {isConnected ? 'WebSocket live' : 'Reconnecting'}
            </span>
            <button
              type="button"
              onClick={() => setShowCreateLot(true)}
              className="px-5 py-2 rounded-full bg-[#0A0B0D] hover:bg-[#1A1C22] text-[#FAF9F6] text-xs font-semibold cursor-pointer spring-transition"
            >
              + Register lot
            </button>
          </div>
        </div>

        {notice && (
          <div className="px-4 py-3 rounded-2xl bg-[#E6F7F0] ring-1 ring-[#0D9468]/25 font-mono-tech text-xs text-[#0A6E4E]">
            {notice}
          </div>
        )}
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-[#FEE2E2]/80 ring-1 ring-[#DC2626]/25 font-mono-tech text-xs text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              label: 'Settled revenue',
              value: `₹${stats ? stats.revenue.toLocaleString('en-IN') : '0'}`,
              sub: 'Confirmed + completed',
              accent: 'text-[#0D9468]',
            },
            {
              label: 'Live occupancy',
              value: `${stats?.occupancyRate ?? 0}%`,
              sub: `${stats?.occupiedSlots ?? 0} of ${stats?.totalSlots ?? 0} bays active`,
              accent: 'text-[#6A6E78]',
            },
            {
              label: 'Sessions & TTL holds',
              value: `${stats?.activeSessions ?? 0} in · ${stats?.activeHolds ?? 0} held`,
              sub: '5:00 atomic locks',
              accent: 'text-[#D97706]',
            },
            {
              label: 'Avg dwell time',
              value: formatDwell(stats?.avgDwellMinutes ?? 0),
              sub: 'From gate timestamps',
              accent: 'text-[#6A6E78]',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="p-6 rounded-3xl bg-white ring-1 ring-[#0A0B0D]/[0.07] shadow-[0_14px_34px_-24px_rgba(10,11,13,0.16)] flex flex-col justify-between"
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

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 bezel-light">
            <div className="bezel-light-core p-6 h-full flex flex-col gap-5">
              <div>
                <div className="font-semibold text-[16px]">7-day settled revenue</div>
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#828690] mt-0.5">
                  SQL aggregation · Completing sessions preserves revenue
                </div>
              </div>
              <div className="h-[225px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats?.chartData || []}>
                    <XAxis
                      dataKey="date"
                      tickFormatter={(v) => String(v).slice(5)}
                      tick={{ fontFamily: 'JetBrains Mono', fontSize: 10, fill: '#828690' }}
                      axisLine={{ stroke: 'rgba(10,11,13,0.08)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontFamily: 'JetBrains Mono', fontSize: 10, fill: '#828690' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [`₹${Number(val ?? 0).toFixed(0)}`, 'Revenue']}
                      contentStyle={{
                        backgroundColor: '#0A0B0D',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '14px',
                        color: '#FAF9F6',
                        fontFamily: 'JetBrains Mono',
                        fontSize: '11px',
                      }}
                    />
                    <Bar dataKey="revenue" radius={[8, 8, 2, 2]}>
                      {(stats?.chartData || []).map((_, idx, arr) => (
                        <Cell
                          key={idx}
                          fill={
                            idx === arr.length - 1
                              ? '#E5A910'
                              : idx >= arr.length - 3
                              ? '#0A0B0D'
                              : '#E6E4DD'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="xl:col-span-5 bezel-light">
            <div className="rounded-[calc(2rem-6px)] bg-[#0A0B0D] text-[#FAF9F6] p-6 h-full flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[15px]">Gate QR Verification</div>
                  <div className="font-mono-tech text-[10px] text-[#828690] mt-0.5">
                    HMAC-SHA256 barrier check-in / check-out
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {scannedPass && (
                    <span className="px-2.5 py-1 rounded-full bg-[#0D9468] font-mono-tech text-[10px] font-semibold">
                      HMAC valid
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setCameraOpen((v) => !v)}
                    className={`px-3 py-1.5 rounded-full font-mono-tech text-[10px] font-semibold inline-flex items-center gap-1.5 cursor-pointer spring-transition ${
                      cameraOpen
                        ? 'bg-[#E5A910] text-[#0A0B0D]'
                        : 'bg-white/[0.08] text-white ring-1 ring-white/12 hover:ring-[#E5A910]/60'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" strokeWidth={1.75} />
                    {cameraOpen ? 'Stop cam' : 'Camera scan'}
                  </button>
                </div>
              </div>

              {cameraOpen && (
                <Suspense
                  fallback={
                    <div className="p-4 rounded-2xl bg-white/[0.05] ring-1 ring-white/10 font-mono-tech text-[11px] text-[#9A9FA8]">
                      Loading camera scanner...
                    </div>
                  }
                >
                  <CameraQrScanner
                    onClose={() => setCameraOpen(false)}
                    onDecoded={(decoded) => {
                      setCameraOpen(false);
                      handleVerifyQr(decoded);
                    }}
                  />
                </Suspense>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Paste signed PKT.... token"
                  className="flex-1 px-3.5 py-2.5 rounded-2xl bg-white/[0.06] ring-1 ring-white/10 font-mono-tech text-xs text-white focus:ring-[#E5A910]/60 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={gateBusy || !qrInput.trim()}
                  onClick={() => handleVerifyQr()}
                  className="px-4 py-2.5 rounded-2xl bg-[#E5A910] text-[#0A0B0D] font-semibold text-xs cursor-pointer disabled:opacity-45"
                >
                  Verify
                </button>
              </div>

              {scannedPass ? (
                <div className="p-4 rounded-2xl bg-white/[0.05] ring-1 ring-white/10 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-mono-tech text-sm font-semibold">
                        {scannedPass.licensePlate}
                      </div>
                      <div className="font-mono-tech text-[10px] text-[#8A8F98]">
                        {scannedPass.passCode} · {scannedPass.driverName}
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#E5A910] text-[#0A0B0D] font-mono-tech text-xs font-bold">
                      {scannedPass.slotNumber}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2.5 border-t border-white/10 font-mono-tech text-[11px]">
                    <span className="text-[#A1A6B2]">Status: {scannedPass.status}</span>
                    <span className="text-[#2DD4A0] font-semibold">
                      Paid ₹{scannedPass.totalAmount}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={gateBusy || scannedPass.status !== 'CONFIRMED'}
                      onClick={() => handleGateAction('check-in')}
                      className="py-2.5 rounded-full bg-[#0D9468] disabled:opacity-35 text-white font-semibold text-xs cursor-pointer"
                    >
                      Check in
                    </button>
                    <button
                      type="button"
                      disabled={
                        gateBusy ||
                        (scannedPass.status !== 'CHECKED_IN' && scannedPass.status !== 'CONFIRMED')
                      }
                      onClick={() => handleGateAction('check-out')}
                      className="py-2.5 rounded-full bg-[#E5A910] disabled:opacity-35 text-[#0A0B0D] font-semibold text-xs cursor-pointer"
                    >
                      Check out &amp; free
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-white/[0.04] ring-1 ring-dashed ring-white/15 flex flex-col gap-2.5">
                  <div className="font-mono-tech text-[11px] text-[#9A9FA8]">
                    Scan with webcam or paste a signed QR token to verify HMAC signature and window.
                  </div>
                  {sampleActiveBooking?.qrToken && (
                    <button
                      type="button"
                      onClick={() => handleVerifyQr(sampleActiveBooking.qrToken!)}
                      className="px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-[#E5A910] hover:text-[#0A0B0D] font-mono-tech text-[10px] font-semibold text-[#E5A910] w-fit cursor-pointer spring-transition"
                    >
                      Load live pass ({sampleActiveBooking.slot?.slotNumber}) →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <section className="bezel-light">
          <div className="bezel-light-core overflow-hidden">
            <div className="px-6 py-4 bg-[#0A0B0D] text-white flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono-tech text-[11px] font-medium tracking-[0.06em]">
                Live bookings ledger ({stats?.recentBookings.pagination.total ?? 0} total)
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/[0.08] ring-1 ring-white/12 font-mono-tech text-[10px] text-white focus:outline-none"
                >
                  <option value="all">All states</option>
                  <option value="CHECKED_IN">Checked in</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="HELD">Held lock</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="EXPIRED">Expired</option>
                </select>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-full bg-white/[0.08] font-mono-tech text-[10px] disabled:opacity-35 cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={page >= (stats?.recentBookings.pagination.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                  className="w-7 h-7 rounded-full bg-white/[0.08] font-mono-tech text-[10px] disabled:opacity-35 cursor-pointer"
                >
                  →
                </button>
              </div>
            </div>

          {isLoading ? (
            <div className="p-6 font-mono-tech text-xs">LOADING LEDGER...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="bg-[#F4F3EF] border-b border-[#0B0C0E] font-mono-tech text-[10px] font-bold text-[#4A4D55]">
                    <th className="py-2.5 px-5">LOT &amp; VEHICLE</th>
                    <th className="py-2.5 px-4">BAY</th>
                    <th className="py-2.5 px-4">WINDOW</th>
                    <th className="py-2.5 px-4">STATE</th>
                    <th className="py-2.5 px-4 text-right">REVENUE</th>
                    <th className="py-2.5 px-5 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E8E2] text-sm">
                  {(stats?.recentBookings.items || []).map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-5">
                        <div className="font-bold text-xs">
                          {b.lot?.code} · {b.lot?.name}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[#4A4D55]">
                          {b.licensePlate} · {b.user?.name || 'Driver'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-xs font-bold">
                        {b.slot?.slotNumber}
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-xs text-[#4A4D55]">
                        {formatShortTime(b.startTime)} → {formatShortTime(b.endTime)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusPill status={b.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech text-xs font-bold">
                        ₹{b.totalAmount}
                      </td>
                      <td className="py-3 px-5 text-right font-mono-tech text-[11px]">
                        <div className="inline-flex gap-3">
                          {(b.status === 'CONFIRMED' || b.status === 'CHECKED_IN') && (
                            <button
                              type="button"
                              onClick={() => handleCompleteBooking(b.id)}
                              className="font-bold text-[#00995E] hover:underline cursor-pointer"
                            >
                              COMPLETE
                            </button>
                          )}
                          {(b.status === 'CONFIRMED' || b.status === 'HELD') && (
                            <button
                              type="button"
                              onClick={() => handleCancelBooking(b.id)}
                              className="font-bold text-[#E11D48] hover:underline cursor-pointer"
                            >
                              CANCEL
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </section>
      </main>

      {/* Register Lot Modal */}
      {showCreateLot && (
        <div className="fixed inset-0 z-50 bg-[#0B0C0E]/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateLot}
            className="w-full max-w-lg rounded-[4px] bg-white border-2 border-[#0B0C0E] overflow-hidden"
          >
            <div className="p-5 bg-[#0B0C0E] text-white flex items-center justify-between">
              <div>
                <div className="font-mono-tech text-[10px] text-[#F5C400] font-bold">
                  PROPERTY ONBOARDING
                </div>
                <div className="font-extrabold text-lg">Register new parking garage</div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateLot(false)}
                className="font-mono-tech text-xs text-[#A1A6B2] hover:text-white cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="p-5 flex flex-col gap-3.5">
              <input
                required
                placeholder="Garage Name (e.g. CyberHub Tower C)"
                value={lotForm.name}
                onChange={(e) => setLotForm({ ...lotForm, name: e.target.value })}
                className="px-3 py-2.5 rounded-[2px] border-[1.5px] border-[#0B0C0E] text-sm"
              />
              <input
                required
                placeholder="Street Address"
                value={lotForm.address}
                onChange={(e) => setLotForm({ ...lotForm, address: e.target.value })}
                className="px-3 py-2.5 rounded-[2px] border border-[#D6D4CC] text-sm"
              />
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  required
                  placeholder="City"
                  value={lotForm.city}
                  onChange={(e) => setLotForm({ ...lotForm, city: e.target.value })}
                  className="px-3 py-2 rounded-[2px] border border-[#D6D4CC] text-sm"
                />
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="Latitude"
                  value={lotForm.latitude}
                  onChange={(e) => setLotForm({ ...lotForm, latitude: e.target.value })}
                  className="px-3 py-2 rounded-[2px] border border-[#D6D4CC] font-mono-tech text-xs"
                />
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="Longitude"
                  value={lotForm.longitude}
                  onChange={(e) => setLotForm({ ...lotForm, longitude: e.target.value })}
                  className="px-3 py-2 rounded-[2px] border border-[#D6D4CC] font-mono-tech text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  type="number"
                  min={10}
                  placeholder="Rate ₹/hr"
                  value={lotForm.pricePerHour}
                  onChange={(e) => setLotForm({ ...lotForm, pricePerHour: e.target.value })}
                  className="px-3 py-2 rounded-[2px] border border-[#D6D4CC] font-mono-tech text-xs"
                />
                <input
                  required
                  type="number"
                  min={4}
                  max={200}
                  placeholder="Total bays"
                  value={lotForm.capacity}
                  onChange={(e) => setLotForm({ ...lotForm, capacity: e.target.value })}
                  className="px-3 py-2 rounded-[2px] border border-[#D6D4CC] font-mono-tech text-xs"
                />
              </div>
              <input
                placeholder="Amenities (comma-separated)"
                value={lotForm.amenities}
                onChange={(e) => setLotForm({ ...lotForm, amenities: e.target.value })}
                className="px-3 py-2 rounded-[2px] border border-[#D6D4CC] text-xs"
              />
              <button
                type="submit"
                disabled={creatingLot}
                className="mt-2 py-3 rounded-[2px] bg-[#F5C400] border-[1.5px] border-[#0B0C0E] font-extrabold text-xs tracking-wider cursor-pointer"
              >
                {creatingLot ? 'SUBMITTING...' : 'SUBMIT FOR ADMIN VERIFICATION →'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default OwnerDashboard;
