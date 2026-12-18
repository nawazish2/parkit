import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import SignageNavbar from '../components/SignageNavbar';
import FloorPlanGrid from '../components/FloorPlanGrid';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useLotSocket, type BaySocketUpdate } from '../hooks/useLotSocket';
import type { Booking, ParkingLot, Slot, Vehicle } from '../types';
import { getDefaultWindow, localInputToIso, toLocalInputValue } from '../utils/time';
import { getApiErrorMessage } from '../utils/errors';

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
}

const LotDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const lotId = Number(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user, token, isAuthenticated } = useAuth();

  const defaults = useMemo(() => {
    const qStart = searchParams.get('startTime');
    const qEnd = searchParams.get('endTime');
    if (qStart && qEnd) {
      const s = new Date(qStart);
      const e = new Date(qEnd);
      if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && e > s) {
        return { startLocal: toLocalInputValue(s), endLocal: toLocalInputValue(e) };
      }
    }
    return getDefaultWindow();
  }, [searchParams]);

  const [startLocal, setStartLocal] = useState(defaults.startLocal);
  const [endLocal, setEndLocal] = useState(defaults.endLocal);
  const [durationHours, setDurationHours] = useState(2);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const defaultVehicle = user?.savedVehicles?.find((v) => v.isDefault) || user?.savedVehicles?.[0];
  const [vehicleType, setVehicleType] = useState<Vehicle['type']>(
    () => defaultVehicle?.type || 'Sedan'
  );
  const [licensePlate, setLicensePlate] = useState(() => defaultVehicle?.plate || '');
  const [conflictNotice, setConflictNotice] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingStep, setBookingStep] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  // Ref prevents stale closure in live WebSocket conflict handler
  const selectedSlotRef = useRef<Slot | null>(null);
  const activeCheckoutSlotIdRef = useRef<number | null>(null);
  useEffect(() => {
    selectedSlotRef.current = selectedSlot;
  }, [selectedSlot]);

  const startIso = useMemo(() => localInputToIso(startLocal), [startLocal]);
  const endIso = useMemo(() => localInputToIso(endLocal), [endLocal]);

  const setDuration = (hrs: number) => {
    setDurationHours(hrs);
    const start = new Date(startLocal);
    if (!isNaN(start.getTime())) {
      setEndLocal(toLocalInputValue(new Date(start.getTime() + hrs * 3600_000)));
    }
  };

  const { data: lot, isLoading: lotLoading } = useQuery({
    queryKey: ['lot', lotId],
    queryFn: async () => (await api.get<ParkingLot>(`/lots/${lotId}`)).data,
    enabled: Number.isInteger(lotId) && lotId > 0,
  });

  const { data: slots = [], isLoading: slotsLoading } = useQuery({
    queryKey: ['lot-slots', lotId, startIso, endIso],
    queryFn: async () =>
      (await api.get<Slot[]>(`/slots/lot/${lotId}`, { params: { startTime: startIso, endTime: endIso } }))
        .data,
    enabled: Number.isInteger(lotId) && lotId > 0,
  });

  const handleBayUpdate = useCallback(
    (update: BaySocketUpdate) => {
      queryClient.setQueryData<Slot[]>(['lot-slots', lotId, startIso, endIso], (prev) =>
        prev
          ? prev.map((s) =>
              s.id === update.slotId
                ? {
                    ...s,
                    availabilityState: update.state,
                    isAvailable: update.state === 'FREE',
                    holdExpiresAt: update.holdExpiresAt ?? null,
                  }
                : s
            )
          : prev
      );

      if (
        selectedSlotRef.current &&
        selectedSlotRef.current.id === update.slotId &&
        activeCheckoutSlotIdRef.current !== update.slotId &&
        update.state !== 'FREE' &&
        user?.role !== 'owner'
      ) {
        setConflictNotice(
          `Bay ${selectedSlotRef.current.slotNumber} was just ${
            update.state === 'HELD' ? 'held by another driver in checkout' : 'booked'
          }. Select another open bay.`
        );
        setSelectedSlot(null);
      }
    },
    [lotId, startIso, endIso, queryClient, user?.role]
  );

  const { isConnected } = useLotSocket({
    lotIds: Number.isInteger(lotId) ? [lotId] : [],
    token,
    onBayUpdate: handleBayUpdate,
  });

  const hours = useMemo(() => {
    const diff = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 3600_000;
    return diff > 0 ? Math.max(1, Math.ceil(diff)) : 0;
  }, [startIso, endIso]);

  const unitRate = selectedSlot ? selectedSlot.hourlyPrice : lot?.pricePerHour || 0;
  const totalAmount = Number((hours * unitRate).toFixed(2));

  const isOwnerOfLot = Boolean(user && lot && (user.role === 'admin' || lot.ownerId === user.id));

  const handleToggleMaintenance = async (slot: Slot) => {
    const nextStatus = slot.status === 'ACTIVE' ? 'MAINTENANCE' : 'ACTIVE';
    await api.patch(`/slots/${slot.id}/status`, { status: nextStatus });
    queryClient.invalidateQueries({ queryKey: ['lot-slots', lotId] });
  };

  const handleReserveAndPay = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/lot/${lotId}` } });
      return;
    }
    if (!lot || !selectedSlot) return;
    if (hours <= 0) {
      setBookingError('Departure time must be after arrival time.');
      return;
    }
    if (licensePlate.trim().length < 4) {
      setBookingError('Enter a valid license plate (e.g. DL3CAF1234).');
      return;
    }

    activeCheckoutSlotIdRef.current = selectedSlot.id;
    setSubmitting(true);
    setBookingError('');
    setConflictNotice('');
    setBookingStep('Locking bay for 5 minutes...');

    try {
      const idempotencyKey = `pkt-${user?.id}-${selectedSlot.id}-${Date.now()}`;
      const holdRes = await api.post<Booking>(
        '/bookings',
        {
          lotId: lot.id,
          slotId: selectedSlot.id,
          startTime: startIso,
          endTime: endIso,
          vehicleType,
          licensePlate: licensePlate.trim().toUpperCase(),
        },
        { headers: { 'Idempotency-Key': idempotencyKey } }
      );
      const heldBooking = holdRes.data;

      setBookingStep('Creating payment order...');
      const orderRes = await api.post('/payment/order', { bookingId: heldBooking.id });
      const { order, key_id, mode, mockCheckoutToken } = orderRes.data;

      if (mode === 'mock' && mockCheckoutToken) {
        setBookingStep('Verifying HMAC signature & minting QR pass...');
        const verifyRes = await api.post('/payment/verify', {
          bookingId: heldBooking.id,
          ...mockCheckoutToken,
        });
        setConfirmedBooking(verifyRes.data.booking);
        queryClient.invalidateQueries({ queryKey: ['lot-slots', lotId] });
        setSelectedSlot(null);
        return;
      }

      const RazorpayCtor = (window as RazorpayWindow).Razorpay;
      if (!RazorpayCtor) {
        throw new Error('Razorpay checkout script failed to load');
      }

      setBookingStep('Opening Razorpay checkout...');
      const rzp = new RazorpayCtor({
        key: key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'PARKIT',
        description: `Bay ${selectedSlot.slotNumber} · ${lot.name}`,
        order_id: order.id,
        handler: async (response: RazorpaySuccessResponse) => {
          try {
            const verifyRes = await api.post('/payment/verify', {
              bookingId: heldBooking.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setConfirmedBooking(verifyRes.data.booking);
            queryClient.invalidateQueries({ queryKey: ['lot-slots', lotId] });
            setSelectedSlot(null);
          } catch (err: unknown) {
            setBookingError(getApiErrorMessage(err, 'Payment verification failed'));
          } finally {
            setSubmitting(false);
            setBookingStep('');
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setBookingStep('');
            setBookingError('Checkout closed. Your 5-minute hold was released.');
            api.put(`/bookings/${heldBooking.id}/cancel`).catch(() => undefined);
          },
        },
        theme: { color: '#0B0C0E' },
      });
      rzp.open();
      return;
    } catch (err: unknown) {
      setBookingError(getApiErrorMessage(err, 'Booking failed'));
      queryClient.invalidateQueries({ queryKey: ['lot-slots', lotId] });
    } finally {
      activeCheckoutSlotIdRef.current = null;
      setSubmitting(false);
      setBookingStep('');
    }
  };

  if (lotLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#FAF9F6]">
        <SignageNavbar variant="concrete" />
        <div className="max-w-[1320px] mx-auto px-6 py-12 font-mono-tech text-xs text-[#6A6E78]">
          Loading garage blueprint...
        </div>
      </div>
    );
  }

  if (!lot) {
    return (
      <div className="min-h-[100dvh] bg-[#FAF9F6]">
        <SignageNavbar variant="concrete" />
        <div className="max-w-lg mx-auto my-20 bezel-light">
          <div className="bezel-light-core p-8">
            <h1 className="font-semibold text-xl mb-2">Garage not found</h1>
            <button
              onClick={() => navigate('/search')}
              className="mt-4 px-5 py-2.5 rounded-full bg-[#0A0B0D] text-[#FAF9F6] text-xs font-semibold cursor-pointer"
            >
              Back to live map
            </button>
          </div>
        </div>
      </div>
    );
  }

  const openCount = slots.filter((s) => s.availabilityState === 'FREE').length;

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-[#0A0B0D] flex flex-col relative">
      <div className="grain-overlay" aria-hidden="true" />
      <SignageNavbar variant="concrete" liveBaysLabel={`${openCount}/${slots.length} bays open`} />

      <div className="max-w-[1360px] w-full mx-auto px-4 md:px-8 pt-8 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#0A0B0D]/[0.08]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate(isOwnerOfLot ? '/owner' : '/search')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.08] hover:ring-[#0A0B0D]/25 text-xs font-medium text-[#555861] hover:text-[#0A0B0D] cursor-pointer spring-transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              {isOwnerOfLot ? 'Terminal' : 'Map'}
            </button>
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 rounded-full bg-[#0A0B0D] text-[#E5A910] font-mono-tech text-xs font-bold">
                {lot.code}
              </span>
              <div>
                <h1 className="font-semibold text-xl md:text-2xl tracking-[-0.03em] leading-tight">
                  {lot.name}
                </h1>
                <div className="font-mono-tech text-[11px] text-[#6A6E78] mt-0.5">
                  {lot.address}, {lot.city} · Clearance {lot.clearanceMeters}m ·{' '}
                  {lot.amenities.join(' · ')}
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 py-2 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.08] font-mono-tech text-xs text-[#555861]">
            Base tariff <span className="text-[#0A0B0D] font-semibold">₹{lot.pricePerHour}/hr</span>
          </div>
        </div>
      </div>

      <div className="flex-1 max-w-[1360px] w-full mx-auto px-4 md:px-8 pb-16 pt-2 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          {slotsLoading ? (
            <div className="h-[460px] rounded-[2rem] bg-white ring-1 ring-[#0A0B0D]/[0.07] animate-pulse" />
          ) : (
            <FloorPlanGrid
              slots={slots}
              selectedSlotId={selectedSlot?.id ?? null}
              onSelectSlot={(slot) => {
                setConflictNotice('');
                setBookingError('');
                setSelectedSlot(slot);
              }}
              isOwnerMode={isOwnerOfLot}
              isConnected={isConnected}
              conflictNotice={conflictNotice}
            />
          )}
        </div>

        <aside className="lg:col-span-4 lg:sticky lg:top-24 bezel-light">
          <div className="bezel-light-core p-6 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-5">
              <div className="p-5 rounded-2xl bg-[#0A0B0D] text-[#FAF9F6] flex items-center justify-between">
                <div>
                  <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#E5A910]">
                    {selectedSlot ? 'Selected bay' : 'No bay selected'}
                  </div>
                  <div className="text-[36px] font-semibold tracking-[-0.04em] leading-none mt-1.5">
                    {selectedSlot ? selectedSlot.slotNumber : '--'}
                  </div>
                  <div className="font-mono-tech text-[10px] text-[#8A8F98] mt-1.5">
                    {selectedSlot
                      ? `Level ${selectedSlot.floor} · ${selectedSlot.slotType}`
                      : 'Click any open bay on the floor plan'}
                  </div>
                </div>
                {selectedSlot && (
                  <span className="px-3 py-1.5 rounded-full bg-white/10 ring-1 ring-white/15 text-[#E5A910] font-mono-tech text-xs font-semibold">
                    ₹{selectedSlot.hourlyPrice}/hr
                  </span>
                )}
              </div>

              {isOwnerOfLot && selectedSlot && (
                <div className="p-4 rounded-2xl bg-[#FEF3C7]/60 ring-1 ring-[#D97706]/25 flex flex-col gap-2.5">
                  <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#92400E] font-semibold">
                    Operator bay control
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleMaintenance(selectedSlot)}
                    className="py-2.5 px-4 rounded-full bg-[#0A0B0D] text-[#FAF9F6] text-xs font-semibold cursor-pointer"
                  >
                    {selectedSlot.status === 'ACTIVE'
                      ? 'Set bay to maintenance'
                      : 'Restore bay to active'}
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#828690]">
                  Parking window
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="p-3 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/[0.07] flex flex-col gap-1">
                    <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#828690]">
                      Arrive
                    </span>
                    <input
                      type="datetime-local"
                      value={startLocal}
                      onChange={(e) => setStartLocal(e.target.value)}
                      className="bg-transparent font-mono-tech text-[11px] font-medium focus:outline-none"
                    />
                  </label>
                  <label className="p-3 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/[0.07] flex flex-col gap-1">
                    <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#828690]">
                      Depart
                    </span>
                    <input
                      type="datetime-local"
                      value={endLocal}
                      onChange={(e) => setEndLocal(e.target.value)}
                      className="bg-transparent font-mono-tech text-[11px] font-medium focus:outline-none"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setDuration(h)}
                      className={`py-2 rounded-full font-mono-tech text-xs font-medium spring-transition cursor-pointer ${
                        durationHours === h
                          ? 'bg-[#0A0B0D] text-[#FAF9F6]'
                          : 'bg-[#FAF9F6] text-[#555861] ring-1 ring-[#0A0B0D]/[0.07] hover:text-[#0A0B0D]'
                      }`}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#828690]">
                  Vehicle &amp; license plate
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as Vehicle['type'])}
                    className="col-span-1 px-3 py-2.5 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/[0.08] font-mono-tech text-xs font-medium focus:outline-none"
                  >
                    <option value="Sedan">Sedan</option>
                    <option value="SUV">SUV</option>
                    <option value="Hatchback">Hatch</option>
                    <option value="EV">EV</option>
                    <option value="Two-Wheeler">2W</option>
                  </select>
                  <input
                    id="vehicle-plate-input"
                    type="text"
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
                    placeholder="DL3CAF1234"
                    className="col-span-2 px-3.5 py-2.5 rounded-2xl bg-white ring-1 ring-[#0A0B0D]/20 focus:ring-2 focus:ring-[#0A0B0D] font-mono-tech text-sm font-semibold tracking-wider uppercase focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-4 border-t border-[#0A0B0D]/[0.08]">
                <div className="flex justify-between text-xs text-[#555861]">
                  <span>
                    {selectedSlot ? `Bay ${selectedSlot.slotNumber}` : 'Selected bay'} ({hours} hrs × ₹{unitRate})
                  </span>
                  <span className="font-mono-tech font-semibold text-[#0A0B0D]">
                    ₹{totalAmount.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[#555861]">
                  <span>Signed HMAC QR pass</span>
                  <span className="font-mono-tech font-medium text-[#0D9468]">Included</span>
                </div>
                <div className="flex items-baseline justify-between pt-3 border-t border-dashed border-[#0A0B0D]/15">
                  <span className="font-mono-tech text-[11px] uppercase tracking-[0.12em] text-[#6A6E78]">
                    Total due
                  </span>
                  <span className="text-[32px] font-semibold tracking-[-0.04em] leading-none">
                    ₹{totalAmount}
                  </span>
                </div>
              </div>

              {bookingError && (
                <div className="p-3.5 rounded-2xl bg-[#FEE2E2]/80 ring-1 ring-[#DC2626]/25 font-mono-tech text-xs text-[#B91C1C]">
                  {bookingError}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                id="hold-and-pay-btn"
                type="button"
                disabled={!selectedSlot || submitting}
                onClick={handleReserveAndPay}
                className="group w-full pl-5 pr-2 py-2.5 rounded-full bg-[#0A0B0D] hover:bg-[#1A1C22] disabled:bg-[#E9E7E0] disabled:text-[#828690] text-[#FAF9F6] font-semibold text-sm flex items-center justify-between gap-2 spring-transition cursor-pointer disabled:cursor-not-allowed active:scale-[0.98]"
              >
                <span className="pl-1">
                  {submitting
                    ? bookingStep || 'Processing...'
                    : !isAuthenticated
                    ? 'Sign in to reserve bay'
                    : selectedSlot
                    ? `Hold ${selectedSlot.slotNumber} & pay ₹${totalAmount}`
                    : 'Select an open bay'}
                </span>
                <span className="w-8 h-8 rounded-full bg-[#E5A910] group-disabled:bg-black/10 text-[#0A0B0D] flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                </span>
              </button>
              <p className="font-mono-tech text-[10px] text-[#828690] text-center leading-4">
                5:00 atomic hold · Server-signed verification · Free refund &gt; 2h prior
              </p>
            </div>
          </div>
        </aside>
      </div>

      {confirmedBooking && (
        <div className="fixed inset-0 z-50 bg-[#0A0B0D]/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bezel-dark">
            <div className="rounded-[calc(2rem-6px)] bg-white overflow-hidden">
              <div className="p-6 bg-[#0A0B0D] text-[#FAF9F6] flex items-center justify-between">
                <div>
                  <div className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#E5A910]">
                    Gate pass issued
                  </div>
                  <div className="font-semibold text-lg mt-0.5">{lot.name}</div>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-[#E5A910] text-[#0A0B0D] font-mono-tech text-sm font-bold">
                  {confirmedBooking.slot?.slotNumber || 'BAY'}
                </span>
              </div>
              <div className="p-7 flex flex-col items-center gap-5">
                <div className="p-4 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/[0.08]">
                  <QRCodeSVG
                    value={confirmedBooking.qrToken || confirmedBooking.passCode || 'PARKIT'}
                    size={180}
                    fgColor="#0A0B0D"
                  />
                </div>
                <div className="font-mono-tech text-sm font-semibold tracking-wider text-[#0A0B0D]">
                  {confirmedBooking.passCode}
                </div>
                <div className="w-full p-3.5 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/[0.07] font-mono-tech text-xs flex justify-between text-[#555861]">
                  <span>Plate: {confirmedBooking.licensePlate}</span>
                  <span className="font-semibold text-[#0A0B0D]">
                    Paid ₹{confirmedBooking.totalAmount}
                  </span>
                </div>
                <div className="w-full grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/bookings')}
                    className="py-3 rounded-full bg-[#0A0B0D] text-[#FAF9F6] font-semibold text-xs cursor-pointer"
                  >
                    Open my passes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmedBooking(null)}
                    className="py-3 rounded-full bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/12 font-semibold text-xs text-[#0A0B0D] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LotDetail;
