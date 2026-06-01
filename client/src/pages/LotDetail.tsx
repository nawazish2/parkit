import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MapPin, Clock, CreditCard, ShieldCheck, Check, ArrowLeft, Loader2, QrCode, AlertTriangle, Star, Sparkles, Zap } from 'lucide-react';
import Navbar from '../components/Navbar';
import AppFooter from '../components/AppFooter';
import SlotGrid from '../components/SlotGrid';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import type { ParkingLot, Slot, Booking } from '../types';
import { safeParseJSON } from '../utils/json';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

const LotDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [lot, setLot] = useState<ParkingLot | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchLotData = async (lotId: string) => {
    try {
      const res = await api.get(`/lots/${lotId}`);
      setLot(res.data);
    } catch (err) {
      console.error('Failed to fetch lot', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchLotData(id);
  }, [id]);

  const [startTime, setStartTime] = useState<string>('');
  const [endTime, setEndTime] = useState<string>('');
  const [durationHours, setDurationHours] = useState(2);
  const [bookingInProgress, setBookingInProgress] = useState(false);
  const [successBooking, setSuccessBooking] = useState<Booking | null>(null);
  const [vehicleType, setVehicleType] = useState<string>('Sedan');
  const [licensePlate, setLicensePlate] = useState<string>('DL3CAF1234');
  const [bookingError, setBookingError] = useState('');
  const [bookingStep, setBookingStep] = useState('');
  const plateValue = licensePlate.toUpperCase();

  useEffect(() => {
    const now = new Date();
    const minutes = now.getMinutes();
    const roundedMinutes = Math.ceil(minutes / 15) * 15;
    const start = new Date(now);
    start.setMinutes(roundedMinutes, 0, 0);
    if (start < now) start.setMinutes(start.getMinutes() + 15);

    const startStr = new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const endStr = new Date(end.getTime() - end.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

    setStartTime(startStr);
    setEndTime(endStr);
    setDurationHours(2);
  }, [id]);

  useEffect(() => {
    if (user?.savedVehicles && user.savedVehicles.length > 0) {
      const defaultVehicle = user.savedVehicles.find(v => v.isDefault) || user.savedVehicles[0];
      setVehicleType(defaultVehicle.type);
      setLicensePlate(defaultVehicle.plate);
    }
  }, [user]);

  useEffect(() => {
    if (startTime) {
      const start = new Date(startTime);
      const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);
      const endStr = new Date(end.getTime() - end.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      setEndTime(endStr);
    }
  }, [startTime, durationHours]);

  if (loading || !lot) {
    return (
      <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-5">
          <div className="w-full max-w-4xl space-y-4 animate-fadeIn">
            <div className="h-28 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 h-[28rem] rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
              <div className="h-[28rem] rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  let hours = 1;
  let timeError = '';
  if (startTime && endTime) {
    const s = new Date(startTime).getTime();
    const e = new Date(endTime).getTime();
    if (e <= s) {
      timeError = 'End time must be after start time';
    } else {
      const diff = (e - s) / (1000 * 60 * 60);
      hours = Math.max(1, Math.ceil(diff));
    }
  }
  const totalAmount = hours * lot.pricePerHour;

  let validationError = timeError;
  if (!validationError && !licensePlate.trim()) {
    validationError = 'License plate number is required';
  } else if (!validationError && licensePlate.trim().length < 6) {
    validationError = 'Enter a valid license plate';
  }

  const handleBookAndPay = async () => {
    if (!selectedSlot) return;
    if (validationError) return;
    setBookingInProgress(true);
    setBookingError('');
    setBookingStep('Creating your booking…');

    try {
      const bookRes = await api.post('/bookings', {
        lotId: lot.id,
        slotId: selectedSlot.id,
        startTime,
        endTime,
        totalAmount,
        vehicleType,
        licensePlate: licensePlate.trim().toUpperCase(),
      });
      const newBooking = bookRes.data;
      setBookingStep('Creating payment order…');

      const orderRes = await api.post('/payment/order', {
        bookingId: newBooking.id,
        amount: totalAmount,
      });

      const { order, key_id } = orderRes.data;

      if (key_id === 'demo_mode' || !(window as any).Razorpay) {
        setBookingStep('Confirming demo payment…');
        const verifyRes = await api.post('/payment/verify', {
          bookingId: newBooking.id,
          razorpay_order_id: order.id,
          razorpay_payment_id: `pay_demo_${Date.now()}`,
          razorpay_signature: 'demo_signature_valid',
        });
        setSuccessBooking(verifyRes.data.booking);
        setBookingInProgress(false);
        setBookingStep('');
        toast({ title: 'Booking confirmed', description: 'Your parking slot is reserved.', variant: 'success' });
        return;
      }

      setBookingStep('Opening payment window…');
      const rzpOptions = {
        key: key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'ParkIt',
        description: `Slot ${selectedSlot.slotNumber} at ${lot.name}`,
        order_id: order.id,
        handler: async (response: any) => {
          try {
            const verifyRes = await api.post('/payment/verify', {
              bookingId: newBooking.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setSuccessBooking(verifyRes.data.booking);
            setBookingInProgress(false);
          } catch (verError) {
            console.error('Payment verification failed', verError);
            setBookingInProgress(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBookingInProgress(false);
            setBookingStep('');
            setBookingError('Payment was cancelled.');
            toast({ title: 'Payment cancelled', description: 'No charge was made.', variant: 'warning' });
            api.put(`/bookings/${newBooking.id}/cancel`).catch(console.error);
          },
        },
        theme: {
          color: '#F97316',
        },
      };

      const rzp = new (window as any).Razorpay(rzpOptions);
      rzp.open();
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Booking failed';
      console.error('Booking failed:', message);
      const isOccupied = message.toLowerCase().includes('occupied');
      const friendly = isOccupied
        ? 'Slot taken by another driver. The grid updated live — please select a different slot.'
        : message;
      setBookingError(friendly);
      toast({ title: isOccupied ? 'Slot conflict' : 'Booking failed', description: friendly, variant: 'error' });
      setBookingInProgress(false);
      setBookingStep('');
    }
  };

  const amenitiesList = safeParseJSON(lot.amenities) as string[];

  return (
    <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col pb-16">
      <Navbar />

      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0">
        <div className="absolute left-[-6rem] top-24 h-80 w-80 rounded-full bg-orange-600/[0.05] blur-3xl" />
        <div className="absolute right-[-5rem] top-[24rem] h-96 w-96 rounded-full bg-amber-500/[0.04] blur-3xl" />
      </div>

      <main className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 w-full space-y-6 mt-6 relative z-10">
        <button
          onClick={() => navigate(user?.role === 'owner' ? '/owner' : '/search')}
          className="flex items-center gap-1.5 text-sm text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {user?.role === 'owner' ? 'Back to dashboard' : 'Back to search'}
        </button>

        <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-6 md:p-8">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
          <div className="pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full bg-orange-500/[0.06] blur-3xl" />

          <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-3 flex-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/[0.08] px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-medium text-emerald-400">
                <Star className="w-2.5 h-2.5 fill-emerald-500" />
                Verified lot
              </div>
              <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-stone-50 leading-tight">{lot.name}</h1>
              <p className="text-stone-400 flex items-center gap-1.5 text-sm">
                <MapPin className="w-4 h-4 text-orange-500 shrink-0" />
                {lot.address}, {lot.city}
              </p>

              {amenitiesList.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {amenitiesList.map(a => (
                    <span key={a} className="text-[10px] font-medium text-stone-300 px-2.5 py-0.5 rounded-full border border-white/[0.06] bg-white/[0.02]">
                      {a}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="relative shrink-0 w-full md:w-44 rounded-2xl border border-white/[0.06] bg-[#0F0D0B] p-5 text-center">
              <div className="text-[10px] text-stone-500 font-medium uppercase tracking-wider mb-1">Hourly rate</div>
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-3xl font-bold gradient-text tabular-nums">₹{lot.pricePerHour}</span>
              </div>
              <div className="text-[10px] text-stone-500 font-medium mt-0.5">per hour</div>
              <div className="mt-3 flex items-center justify-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/[0.08] border border-emerald-500/20 px-2.5 py-1 rounded-full font-medium">
                <ShieldCheck className="w-3 h-3" /> 24/7 Security
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-6">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
              <div className="relative">
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="text-lg font-semibold text-stone-50">Pick a spot</h2>
                  <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-medium text-orange-400">
                    <Zap className="h-3 w-3" />
                    Live updates
                  </div>
                </div>
                <p className="text-stone-500 text-xs mb-5">
                  {user?.role === 'owner'
                    ? 'Click any slot to inspect. Green = available, dim = occupied.'
                    : 'Pick an available spot. Selections lock instantly to prevent double-booking.'
                  }
                </p>
                <SlotGrid
                  lotId={lot.id}
                  selectedSlot={selectedSlot}
                  onSelectSlot={setSelectedSlot}
                  isOwner={user?.role === 'owner'}
                  onConflict={() => toast({ title: 'Slot taken', description: 'Someone just booked your selected slot. Pick another one below.', variant: 'error' })}
                />
              </div>
            </section>
          </div>

          <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-6 sticky top-20">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
            <div className="relative">
              <h2 className="text-base font-semibold text-stone-50 flex items-center gap-2 pb-4 border-b border-white/[0.06]">
                {user?.role === 'owner' ? (
                  <>
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                      <ShieldCheck className="w-3.5 h-3.5 text-orange-400" />
                    </div>
                    Owner inspector
                  </>
                ) : (
                  <>
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                      <Clock className="w-3.5 h-3.5 text-orange-400" />
                    </div>
                    Reservation
                  </>
                )}
              </h2>

              {user?.role === 'owner' ? (
                <div className="space-y-4 pt-5">
                  <div className="rounded-xl border border-orange-500/20 bg-gradient-to-br from-orange-500/[0.06] to-amber-500/[0.03] p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-orange-400">
                      <Sparkles className="h-3 w-3" />
                      Property management
                    </div>
                    <p className="text-xs text-stone-400 leading-relaxed">
                      You're inspecting this property as the owner. Drivers see a reservation panel here.
                    </p>
                    <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 pt-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live updates enabled
                    </div>
                  </div>

                  {selectedSlot ? (
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-stone-500">Status</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium uppercase border ${
                          selectedSlot.isAvailable
                            ? 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-400'
                            : 'border-rose-500/20 bg-rose-500/[0.08] text-rose-400'
                        }`}>
                          {selectedSlot.isAvailable ? 'Available' : 'Occupied'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-stone-500">Slot</span>
                        <span className="text-sm font-mono font-semibold text-stone-50 bg-white/[0.04] px-2.5 py-0.5 rounded-md border border-white/[0.06]">{selectedSlot.slotNumber}</span>
                      </div>

                      <Button
                        onClick={async () => {
                          try {
                            const newAvailability = !selectedSlot.isAvailable;
                            await api.patch(`/slots/${selectedSlot.id}/availability`, { isAvailable: newAvailability });
                            setSelectedSlot({ ...selectedSlot, isAvailable: newAvailability });
                            toast({
                              title: newAvailability ? 'Slot unblocked' : 'Slot blocked',
                              description: newAvailability ? 'Drivers can now book this slot.' : 'This slot is now unavailable for booking.',
                              variant: 'success',
                            });
                          } catch (err: any) {
                            toast({
                              title: 'Action failed',
                              description: err.response?.data?.message || 'Could not update slot availability',
                              variant: 'error',
                            });
                          }
                        }}
                        className={`w-full text-xs font-semibold rounded-lg ${
                          selectedSlot.isAvailable
                            ? 'bg-rose-500/[0.08] hover:bg-rose-500/15 text-rose-300 border border-rose-500/20'
                            : 'bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white'
                        }`}
                      >
                        {selectedSlot.isAvailable ? 'Block this slot' : 'Unblock this slot'}
                      </Button>

                      {!selectedSlot.isAvailable && (
                        <>
                          <Button
                            onClick={() => {
                              toast({ title: 'Booking cancelled (demo)', description: 'Slot freed instantly.', variant: 'success' });
                              setSelectedSlot({ ...selectedSlot, isAvailable: true });
                            }}
                            className="w-full text-xs bg-rose-500/[0.08] hover:bg-rose-500/15 text-rose-300 border border-rose-500/20 rounded-lg"
                          >
                            Cancel booking (demo)
                          </Button>
                          <Button
                            onClick={() => {
                              toast({ title: 'Booking extended (demo)', description: 'Booking duration extended.', variant: 'success' });
                            }}
                            className="w-full text-xs bg-white/[0.04] hover:bg-white/[0.06] text-stone-200 border border-white/[0.06] rounded-lg"
                          >
                            Extend booking (demo)
                          </Button>
                          <Button
                            onClick={() => {
                              toast({ title: 'Marked as completed', description: 'Booking marked complete. Slot released.', variant: 'success' });
                              setSelectedSlot({ ...selectedSlot, isAvailable: true });
                            }}
                            className="w-full text-xs bg-emerald-500/[0.08] hover:bg-emerald-500/15 text-emerald-300 border border-emerald-500/20 rounded-lg"
                          >
                            Mark as completed
                          </Button>
                          <Button
                            onClick={() => {
                              toast({ title: 'Parking Pass (demo)', description: `QR pass for slot ${selectedSlot.slotNumber}.`, variant: 'success' });
                            }}
                            className="w-full text-xs bg-white/[0.04] hover:bg-white/[0.06] text-stone-200 border border-white/[0.06] rounded-lg"
                          >
                            <QrCode className="w-3 h-3 mr-1 inline" /> View pass (demo)
                          </Button>
                        </>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500 text-center py-6">Click any slot to view status.</p>
                  )}
                </div>
              ) : selectedSlot ? (
                <div className="space-y-5 pt-5">
                  <div className="rounded-xl border border-orange-500/20 bg-gradient-to-br from-orange-500/[0.08] to-amber-500/[0.04] px-4 py-3 flex items-center justify-between">
                    <span className="text-xs font-medium text-stone-300">Selected</span>
                    <span className="text-lg font-mono font-bold text-stone-50 px-3 py-0.5 rounded-md bg-gradient-to-b from-amber-500 to-orange-600 text-white shadow-[0_0_16px_-4px_rgba(249,115,22,0.6)]">
                      {selectedSlot.slotNumber}
                    </span>
                  </div>

                  <div className="flex gap-1.5">
                    {[1, 2, 4].map(h => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => {
                          const now = new Date();
                          now.setMinutes(now.getMinutes() + 1);
                          setStartTime(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
                          setDurationHours(h);
                        }}
                        className="flex-1 text-[11px] font-medium rounded-lg border border-white/[0.06] bg-white/[0.02] text-stone-300 hover:bg-white/[0.05] py-1.5"
                      >
                        {h}h
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1 block">
                        Start
                      </label>
                      <Input
                        type="datetime-local"
                        value={startTime}
                        onChange={e => setStartTime(e.target.value)}
                        aria-label="Start time"
                        className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 rounded-lg h-9 px-3 text-sm focus:border-orange-500/50"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider">Duration</label>
                        <span className="text-sm font-semibold text-stone-50 tabular-nums">{durationHours}h</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="8"
                        step="1"
                        value={durationHours}
                        onChange={(e) => setDurationHours(Number(e.target.value))}
                        className="w-full accent-orange-500"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1 block">
                        End
                      </label>
                      <Input
                        type="datetime-local"
                        value={endTime}
                        onChange={e => {
                          const newEnd = e.target.value;
                          setEndTime(newEnd);
                          if (startTime) {
                            const s = new Date(startTime).getTime();
                            const e = new Date(newEnd).getTime();
                            const diffHours = Math.max(1, Math.ceil((e - s) / (1000 * 60 * 60)));
                            setDurationHours(Math.min(8, diffHours));
                          }
                        }}
                        aria-label="End time"
                        className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 rounded-lg h-9 px-3 text-sm focus:border-orange-500/50"
                      />
                    </div>
                  </div>

                  {user?.savedVehicles && user.savedVehicles.length > 0 && (
                    <div>
                      <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1 block">
                        Saved vehicle
                      </label>
                      <select
                        onChange={e => {
                          const val = e.target.value;
                          if (val) {
                            const found = user.savedVehicles?.find(v => v.plate === val);
                            if (found) {
                              setVehicleType(found.type);
                              setLicensePlate(found.plate);
                            }
                          }
                        }}
                        value={user.savedVehicles.some(v => v.plate === licensePlate) ? licensePlate : ''}
                        aria-label="Use saved vehicle"
                        className="w-full bg-[#0F0D0B] border border-white/[0.06] text-stone-100 rounded-lg h-9 px-3 text-sm focus:outline-none focus:border-orange-500/50 cursor-pointer"
                      >
                        <option value="">— Choose —</option>
                        {user.savedVehicles.map(v => (
                          <option key={v.plate} value={v.plate}>
                            {v.label ? `${v.label} (${v.plate})` : `${v.type} - ${v.plate}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1 block">
                        Type
                      </label>
                      <select
                        value={vehicleType}
                        onChange={e => setVehicleType(e.target.value)}
                        aria-label="Vehicle type"
                        className="w-full bg-[#0F0D0B] border border-white/[0.06] text-stone-100 rounded-lg h-9 px-3 text-sm focus:outline-none focus:border-orange-500/50 cursor-pointer"
                      >
                        <option value="Sedan">Sedan</option>
                        <option value="SUV">SUV</option>
                        <option value="Hatchback">Hatchback</option>
                        <option value="Motorcycle">Motorcycle</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1 block">
                        Plate
                      </label>
                      <Input
                        type="text"
                        placeholder="MH12AB1234"
                        value={plateValue}
                        onChange={e => setLicensePlate(e.target.value.toUpperCase())}
                        maxLength={15}
                        autoComplete="off"
                        aria-label="License plate"
                        className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 rounded-lg h-9 px-3 text-sm uppercase focus:border-orange-500/50"
                      />
                    </div>
                  </div>

                  {validationError && (
                    <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/[0.07] border border-rose-500/20 px-3 py-2 rounded-lg">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {validationError}
                    </div>
                  )}

                  {bookingError && !validationError && (
                    <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/[0.07] border border-amber-500/20 px-3 py-2 rounded-lg">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {bookingError}
                    </div>
                  )}

                  <div className="border-t border-dashed border-white/[0.06] my-1" />

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-stone-400">
                      <span>Duration</span>
                      <span className="font-medium text-stone-200">{hours} {hours === 1 ? 'hour' : 'hours'}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-stone-400">
                      <span>Rate</span>
                      <span className="font-medium text-stone-200">₹{lot.pricePerHour}/hr</span>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
                      <span className="font-semibold text-stone-50">Total</span>
                      <span className="text-2xl font-bold gradient-text tabular-nums">₹{totalAmount}</span>
                    </div>
                  </div>

                  <Button
                    onClick={handleBookAndPay}
                    disabled={bookingInProgress || !!validationError}
                    className="w-full h-12 gap-2 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-sm font-semibold text-white shadow-[0_0_24px_-8px_rgba(249,115,22,0.6)] hover:from-amber-400 hover:to-orange-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-1"
                  >
                    {bookingInProgress ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> {bookingStep || 'Processing…'}</>
                    ) : (
                      <><CreditCard className="w-4 h-4" /> Pay ₹{totalAmount}</>
                    )}
                  </Button>
                </div>
              ) : (
                <div className="py-12 text-center space-y-3">
                  <div className="w-11 h-11 bg-white/[0.03] rounded-xl flex items-center justify-center mx-auto border border-white/[0.06]">
                    <MapPin className="w-5 h-5 text-stone-600" />
                  </div>
                  <p className="text-xs text-stone-500 px-3">Select an available slot from the grid first.</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
      <AppFooter />

      <Dialog open={!!successBooking} onOpenChange={(open) => { if (!open) { setSuccessBooking(null); setSelectedSlot(null); } }}>
        <DialogContent className="max-w-md w-full p-0 text-center border-white/[0.08] bg-[#14110F] text-stone-50 rounded-2xl overflow-hidden">
          <div className="relative px-7 pt-8 pb-5">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-orange-500/[0.05] to-transparent" />
            <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 h-32 w-60 rounded-full bg-orange-500/[0.15] blur-3xl" />

            <div className="relative">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-[0_0_30px_-5px_rgba(249,115,22,0.6)]">
                <Check className="w-7 h-7 text-white" strokeWidth={3} />
              </div>
              <DialogTitle className="text-2xl font-bold text-stone-50 text-center mt-5 tracking-tight">Booking confirmed</DialogTitle>
              <DialogDescription className="text-sm text-stone-400 text-center mt-1.5">
                Your parking spot is reserved. Show the QR at the gate.
              </DialogDescription>
            </div>
          </div>

          {successBooking && (
            <div className="px-7 pb-7 space-y-5">
              {successBooking.qrCode && (
                <div className="p-4 bg-white rounded-2xl w-fit mx-auto shadow-[0_8px_30px_-8px_rgba(0,0,0,0.5)]">
                  <img src={successBooking.qrCode} alt="Access QR" className="w-52 h-52 object-contain" />
                </div>
              )}

              {successBooking.qrCode && (
                <>
                  <div className="text-center">
                    <div className="text-xs text-stone-500">Pass valid until</div>
                    <div className="text-lg font-mono font-semibold text-stone-50 mt-0.5 tabular-nums">
                      {new Date(successBooking.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      {
                        label: 'Download',
                        onClick: () => {
                          const link = document.createElement('a');
                          link.href = successBooking.qrCode!;
                          link.download = `parkit-pass-${successBooking.id}.png`;
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                        },
                      },
                      {
                        label: 'Print',
                        onClick: () => {
                          const w = window.open('', '_blank');
                          if (w) {
                            w.document.write(`<html><head><title>ParkIt Pass #${successBooking.id}</title></head><body style="text-align:center; font-family:sans-serif; padding:40px; background:#FAFAF9;"><h2>ParkIt Access Pass</h2><img src="${successBooking.qrCode}" style="width:300px; height:300px;" /><p><strong>Slot:</strong> ${selectedSlot?.slotNumber} | <strong>Lot:</strong> ${lot.name}</p><p>Valid until: ${new Date(successBooking.endTime).toLocaleString()}</p></body></html>`);
                            w.document.close();
                            w.focus();
                            setTimeout(() => w.print(), 500);
                          }
                        },
                      },
                      { label: 'Wallet', onClick: () => alert('Add to Wallet is a demo feature.') },
                    ].map(a => (
                      <Button key={a.label} variant="outline" size="sm" onClick={a.onClick} className="text-xs rounded-full border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] text-stone-200">
                        {a.label}
                      </Button>
                    ))}
                  </div>
                </>
              )}

              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-left space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-stone-500">Location</span><span className="font-medium text-stone-100">{lot.name}</span></div>
                <div className="flex justify-between"><span className="text-stone-500">Slot</span><span className="font-mono font-semibold text-orange-400">{selectedSlot?.slotNumber}</span></div>
                <div className="flex justify-between"><span className="text-stone-500">Vehicle</span><span className="font-medium text-stone-100">{successBooking.vehicleType || 'Sedan'}</span></div>
                {successBooking.licensePlate && (
                  <div className="flex justify-between"><span className="text-stone-500">Plate</span><span className="font-mono font-semibold text-stone-100 uppercase">{successBooking.licensePlate}</span></div>
                )}
                <div className="flex justify-between"><span className="text-stone-500">Arrival</span><span className="text-stone-100">{new Date(startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <Button
                  onClick={() => { setSuccessBooking(null); setSelectedSlot(null); navigate('/bookings'); }}
                  className="flex-1 h-11 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-white font-semibold hover:from-amber-400 hover:to-orange-500 shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)] cursor-pointer"
                >
                  View my bookings
                </Button>
                <Button
                  onClick={() => { setSuccessBooking(null); setSelectedSlot(null); }}
                  variant="outline"
                  className="flex-1 h-11 rounded-full border-white/[0.08] bg-white/[0.02] text-stone-200 hover:bg-white/[0.05] font-semibold cursor-pointer"
                >
                  Done
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LotDetail;
