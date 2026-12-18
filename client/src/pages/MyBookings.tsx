import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import SignageNavbar from '../components/SignageNavbar';
import { StatusPill } from '../components/StatusPill';
import api from '../api/axios';
import type { Booking, PaginatedResponse } from '../types';
import { formatCountdown, formatShortTime, formatWindowCompact } from '../utils/time';
import { getApiErrorMessage } from '../utils/errors';

const MyBookings: React.FC = () => {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<'all' | 'active' | 'history'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [actionBusyId, setActionBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [inspectPass, setInspectPass] = useState<Booking | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['my-bookings', page],
    queryFn: async () =>
      (await api.get<PaginatedResponse<Booking>>('/bookings', { params: { page, limit: 15 } })).data,
  });

  const bookings = data?.items || [];
  const activePass =
    bookings.find((b) => b.status === 'CHECKED_IN') ||
    bookings.find((b) => b.status === 'CONFIRMED');

  const filteredBookings = bookings.filter((b) => {
    if (filter === 'active') return ['HELD', 'CONFIRMED', 'CHECKED_IN'].includes(b.status);
    if (filter === 'history') return ['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(b.status);
    return true;
  });

  const handleExtend = async (booking: Booking, additionalHours: number) => {
    setActionBusyId(booking.id);
    setError('');
    setNotice('');
    try {
      const orderRes = await api.post('/payment/extend-order', {
        bookingId: booking.id,
        additionalHours,
      });
      const { mode, mockCheckoutToken } = orderRes.data;
      if (mode === 'mock' && mockCheckoutToken) {
        await api.post('/payment/verify-extend', {
          bookingId: booking.id,
          additionalHours,
          ...mockCheckoutToken,
        });
        setNotice(`Extended bay ${booking.slot?.slotNumber || ''} by +${additionalHours} hr.`);
        queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      } else {
        setError('Live Razorpay extension checkout requires Razorpay keys configured.');
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Could not extend booking'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancel = async (bookingId: number) => {
    setActionBusyId(bookingId);
    setError('');
    setNotice('');
    try {
      const res = await api.put(`/bookings/${bookingId}/cancel`);
      const refund = Number(res.data?.booking?.refundAmount || 0);
      setNotice(
        refund > 0
          ? `Booking cancelled. Policy refund of ₹${refund} initiated.`
          : 'Booking cancelled and bay released.'
      );
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Could not cancel booking'));
    } finally {
      setActionBusyId(null);
    }
  };

  const copyQrToken = (token: string) => {
    navigator.clipboard?.writeText(token);
    setNotice('Signed HMAC QR token copied (paste into Owner Gate Scanner to test check-in/out).');
  };

  const countdown = activePass ? formatCountdown(activePass.endTime, nowMs) : null;

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-[#0A0B0D] flex flex-col relative">
      <div className="grain-overlay" aria-hidden="true" />
      <SignageNavbar variant="concrete" />

      <main className="max-w-[1280px] w-full mx-auto px-4 md:px-8 py-10 flex flex-col gap-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#828690]">
              Signed HMAC-SHA256 access passes
            </span>
            <h1 className="text-[34px] md:text-[42px] font-semibold tracking-[-0.035em] leading-tight mt-1">
              Gate passes &amp;{' '}
              <span className="font-editorial italic font-normal text-[#555861]">ledger.</span>
            </h1>
          </div>
          <Link
            to="/search"
            className="px-5 py-2.5 rounded-full bg-[#0A0B0D] text-[#FAF9F6] hover:bg-[#1A1C22] text-xs font-semibold w-fit spring-transition"
          >
            + Book new bay
          </Link>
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

        {activePass && (
          <section className="bezel-light">
            <div className="bezel-light-core flex flex-col md:flex-row overflow-hidden">
              <div className="flex-1 p-7 md:p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <StatusPill
                    status={activePass.status}
                    suffix={activePass.status === 'CHECKED_IN' ? 'Barrier 01' : 'Ready to scan'}
                  />
                  {countdown && (
                    <span className="px-3 py-1 rounded-full bg-[#E6F7F0] ring-1 ring-[#0D9468]/20 font-mono-tech text-[11px] font-semibold text-[#0A6E4E]">
                      {countdown.expired ? 'Session ended' : `${countdown.text} remaining`}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-semibold text-2xl md:text-3xl tracking-[-0.03em]">
                      {activePass.lot?.name || `Garage #${activePass.lotId}`}
                    </h2>
                    <div className="font-mono-tech text-xs text-[#6A6E78] mt-1">
                      {activePass.lot?.code || 'P1'} · {activePass.lot?.address} · Level{' '}
                      {activePass.slot?.floor || 'B1'}
                    </div>
                  </div>
                  <div className="px-5 py-3 rounded-2xl bg-[#0A0B0D] text-[#FAF9F6] text-center">
                    <div className="font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[#E5A910]">
                      Assigned bay
                    </div>
                    <div className="text-[30px] font-semibold tracking-[-0.03em] leading-none mt-1">
                      {activePass.slot?.slotNumber || `S-${activePass.slotId}`}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-dashed border-[#0A0B0D]/15">
                  <div>
                    <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#828690]">
                      Plate
                    </div>
                    <div className="font-mono-tech text-sm font-semibold mt-0.5">
                      {activePass.licensePlate}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#828690]">
                      Window
                    </div>
                    <div className="font-mono-tech text-sm font-semibold mt-0.5">
                      {formatShortTime(activePass.startTime)} → {formatShortTime(activePass.endTime)}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#828690]">
                      Check-in
                    </div>
                    <div className="font-mono-tech text-sm font-semibold mt-0.5">
                      {activePass.checkedInAt ? formatShortTime(activePass.checkedInAt) : 'Pending'}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#828690]">
                      Settled
                    </div>
                    <div className="font-mono-tech text-sm font-semibold mt-0.5">
                      ₹{activePass.totalAmount}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={actionBusyId === activePass.id}
                    onClick={() => handleExtend(activePass, 1)}
                    className="px-4 py-2 rounded-full bg-[#0A0B0D] text-[#FAF9F6] hover:bg-[#1A1C22] text-xs font-semibold cursor-pointer spring-transition"
                  >
                    Extend +1 hr
                  </button>
                  <button
                    type="button"
                    disabled={actionBusyId === activePass.id}
                    onClick={() => handleExtend(activePass, 2)}
                    className="px-4 py-2 rounded-full bg-white ring-1 ring-[#0A0B0D]/15 hover:ring-[#0A0B0D]/35 text-xs font-semibold cursor-pointer spring-transition"
                  >
                    Extend +2 hrs
                  </button>
                  {activePass.qrToken && (
                    <button
                      type="button"
                      onClick={() => copyQrToken(activePass.qrToken!)}
                      className="px-4 py-2 rounded-full bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/10 hover:ring-[#0A0B0D]/25 font-mono-tech text-[11px] font-medium cursor-pointer spring-transition"
                    >
                      Copy HMAC token
                    </button>
                  )}
                  {activePass.status === 'CONFIRMED' && (
                    <button
                      type="button"
                      disabled={actionBusyId === activePass.id}
                      onClick={() => handleCancel(activePass.id)}
                      className="px-4 py-2 rounded-full bg-[#FEE2E2]/80 ring-1 ring-[#DC2626]/25 text-[#B91C1C] text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <div className="md:w-[260px] shrink-0 bg-[#FAF9F6] md:border-l border-t md:border-t-0 border-dashed border-[#0A0B0D]/15 p-7 flex flex-col items-center justify-center gap-3">
                <div className="p-3.5 rounded-2xl bg-white ring-1 ring-[#0A0B0D]/[0.08]">
                  <QRCodeSVG
                    value={activePass.qrToken || activePass.passCode || String(activePass.id)}
                    size={140}
                    fgColor="#0A0B0D"
                  />
                </div>
                <div className="font-mono-tech text-xs font-semibold">
                  {activePass.passCode || `PKT-${activePass.id}`}
                </div>
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#828690] text-center">
                  Scan at entry / exit barrier
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="bezel-light">
          <div className="bezel-light-core overflow-hidden">
            <div className="px-6 py-4 bg-[#0A0B0D] text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1.5">
                {(
                  [
                    ['all', `All (${bookings.length})`],
                    ['active', 'Active & upcoming'],
                    ['history', 'History'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer spring-transition ${
                      filter === key
                        ? 'bg-[#E5A910] text-[#0A0B0D] font-semibold'
                        : 'bg-white/[0.06] text-[#A1A6B2] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 font-mono-tech text-[11px] text-[#8A8F98]">
                <span>
                  Page {data?.pagination.page || 1} / {data?.pagination.totalPages || 1}
                </span>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-full bg-white/[0.08] text-white disabled:opacity-35 cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={page >= (data?.pagination.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                  className="w-7 h-7 rounded-full bg-white/[0.08] text-white disabled:opacity-35 cursor-pointer"
                >
                  →
                </button>
              </div>
            </div>

            {isLoading ? (
              <div className="p-8 font-mono-tech text-xs text-[#6A6E78]">Loading passes...</div>
            ) : filteredBookings.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center gap-3">
                <div className="font-semibold">No bookings in this view yet.</div>
                <Link
                  to="/search"
                  className="px-5 py-2.5 rounded-full bg-[#0A0B0D] text-[#FAF9F6] text-xs font-semibold"
                >
                  Find a parking bay
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[740px]">
                  <thead>
                    <tr className="bg-[#FAF9F6] border-b border-[#0A0B0D]/[0.07] font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#828690]">
                      <th className="py-3 px-6">Garage hub</th>
                      <th className="py-3 px-4">Bay</th>
                      <th className="py-3 px-4">Time window</th>
                    <th className="py-2.5 px-4">STATE</th>
                    <th className="py-2.5 px-4 text-right">AMOUNT</th>
                    <th className="py-2.5 px-5 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E8E2] text-sm">
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAF9F6]">
                      <td className="py-3.5 px-5 font-bold">
                        {b.lot?.code ? `${b.lot.code} · ` : ''}
                        {b.lot?.name || `Lot #${b.lotId}`}
                        <div className="font-mono-tech text-[10px] font-normal text-[#737780]">
                          {b.licensePlate} · {b.vehicleType}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-tech text-xs font-bold">
                        {b.slot?.slotNumber || `#${b.slotId}`}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tech text-xs text-[#4A4D55]">
                        {formatWindowCompact(b.startTime, b.endTime)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill status={b.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tech text-xs font-bold">
                        ₹{b.totalAmount}
                        {b.refundAmount > 0 && (
                          <div className="text-[10px] text-[#00995E]">REFUND ₹{b.refundAmount}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-tech text-xs">
                        <div className="inline-flex gap-3">
                          {b.qrToken && (
                            <button
                              type="button"
                              onClick={() => setInspectPass(b)}
                              className="font-bold underline cursor-pointer"
                            >
                              QR PASS
                            </button>
                          )}
                          {(b.status === 'CONFIRMED' || b.status === 'HELD') && (
                            <button
                              type="button"
                              disabled={actionBusyId === b.id}
                              onClick={() => handleCancel(b.id)}
                              className="font-bold text-[#E11D48] cursor-pointer"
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

      {inspectPass && (
        <div className="fixed inset-0 z-50 bg-[#0A0B0D]/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bezel-dark">
            <div className="rounded-[calc(2rem-6px)] bg-white overflow-hidden">
              <div className="p-5 bg-[#0A0B0D] text-[#FAF9F6] flex items-center justify-between">
                <div>
                  <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#E5A910]">
                    {inspectPass.passCode}
                  </div>
                  <div className="font-semibold text-base mt-0.5">{inspectPass.lot?.name}</div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#E5A910] text-[#0A0B0D] font-mono-tech text-xs font-bold">
                  {inspectPass.slot?.slotNumber}
                </span>
              </div>
              <div className="p-6 flex flex-col items-center gap-4">
                <div className="p-3.5 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/[0.08]">
                  <QRCodeSVG value={inspectPass.qrToken || ''} size={180} fgColor="#0A0B0D" />
                </div>
                {inspectPass.qrToken && (
                  <button
                    type="button"
                    onClick={() => copyQrToken(inspectPass.qrToken!)}
                    className="w-full py-2.5 rounded-full bg-[#0A0B0D] text-[#FAF9F6] font-semibold text-xs cursor-pointer"
                  >
                    Copy signed HMAC token
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectPass(null)}
                  className="w-full py-2.5 rounded-full bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/12 text-xs font-semibold text-[#0A0B0D] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyBookings;
