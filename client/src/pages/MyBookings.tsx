import React, { useState, useEffect } from 'react';
import {
  Calendar, Clock, MapPin, QrCode, XCircle, CheckCircle2,
  Loader2, Download, AlertTriangle, Ticket, Car, ChevronRight,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import AppFooter from '../components/AppFooter';
import api from '../api/axios';
import type { Booking } from '../types';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/toast';
import EmptyStateCard from '../components/dashboard/EmptyStateCard';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

const MyBookings: React.FC = () => {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedQR, setSelectedQR] = useState<Booking | null>(null);
  const [selectedBookingForReceipt, setSelectedBookingForReceipt] = useState<Booking | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(new Date());
  const [extendBooking, setExtendBooking] = useState<Booking | null>(null);
  const [extendHours, setExtendHours] = useState<number>(1);
  const [extending, setExtending] = useState<boolean>(false);
  const [extendStep, setExtendStep] = useState('');
  const [feedback, setFeedback] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const getCountdownText = (startTimeStr: string, endTimeStr: string) => {
    const start = new Date(startTimeStr).getTime();
    const end = new Date(endTimeStr).getTime();
    const current = now.getTime();

    if (current < start) {
      const diff = start - current;
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);
      return {
        text: `Starts in ${hours}h ${mins}m ${secs}s`,
        tone: 'blue' as const,
      };
    } else if (current >= start && current <= end) {
      const diff = end - current;
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);
      const isUrgent = diff < 15 * 60 * 1000;
      return {
        text: `${hours}h ${mins}m ${secs}s left`,
        tone: isUrgent ? ('rose' as const) : ('emerald' as const),
      };
    } else {
      return {
        text: 'Session ended',
        tone: 'muted' as const,
      };
    }
  };

  const fetchBookings = async () => {
    setError('');
    setFeedback('');
    try {
      const res = await api.get('/bookings');
      setBookings(res.data);
      localStorage.setItem('parkit_bookings_cache', JSON.stringify(res.data));
      setIsOfflineMode(false);
    } catch (err) {
      console.error('Failed to fetch bookings', err);
      const cached = localStorage.getItem('parkit_bookings_cache');
      if (cached) {
        try { setBookings(JSON.parse(cached)); } catch { setError('Cached data is corrupted.'); }
        setIsOfflineMode(true);
      } else {
        setError('Failed to load bookings.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancel = async (bookingId: number) => {
    setCancellingId(bookingId);
    setConfirmCancelId(null);
    setFeedback('');
    try {
      await api.put(`/bookings/${bookingId}/cancel`);
      await fetchBookings();
      setFeedback('Booking cancelled.');
      toast({ title: 'Booking cancelled', description: 'Your reservation was cancelled.', variant: 'success' });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to cancel booking');
      toast({ title: 'Cancel failed', description: err.response?.data?.message || 'Failed to cancel booking', variant: 'error' });
    } finally {
      setCancellingId(null);
    }
  };

  const handleExtendBooking = async () => {
    if (!extendBooking) return;
    setExtending(true);
    setError('');
    setFeedback('');
    setExtendStep('Creating extension order…');

    try {
      const orderRes = await api.post('/payment/extend-order', {
        bookingId: extendBooking.id,
        additionalHours: extendHours,
      });

      const { order, key_id } = orderRes.data;

      if (key_id === 'demo_mode' || !(window as any).Razorpay) {
        setExtendStep('Confirming demo payment…');
        await api.post('/payment/verify-extend', {
          bookingId: extendBooking.id,
          additionalHours: extendHours,
          razorpay_order_id: order.id,
          razorpay_payment_id: `pay_demo_extend_${Date.now()}`,
          razorpay_signature: 'demo_signature_valid',
        });
        await fetchBookings();
        setExtendBooking(null);
        setExtending(false);
        setExtendStep('');
        setFeedback('Reservation extended.');
        toast({ title: 'Reservation extended', description: 'Your booking has been extended.', variant: 'success' });
        return;
      }

      setExtendStep('Opening payment window…');

      const rzpOptions = {
        key: key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'ParkIt Extension',
        description: `Extend slot ${extendBooking.slot?.slotNumber} by ${extendHours} hrs`,
        order_id: order.id,
        handler: async (response: any) => {
          try {
            await api.post('/payment/verify-extend', {
              bookingId: extendBooking.id,
              additionalHours: extendHours,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await fetchBookings();
            setExtendBooking(null);
            setExtending(false);
            setFeedback('Reservation extended.');
            toast({ title: 'Reservation extended', description: 'Your booking has been extended.', variant: 'success' });
          } catch (verErr) {
            console.error('Extension verification failed', verErr);
            setError('Extension verification failed.');
            toast({ title: 'Extend failed', description: 'Could not verify extension payment.', variant: 'error' });
          }
        },
        modal: {
          ondismiss: () => {
            setExtending(false);
            setExtendStep('');
            toast({ title: 'Payment cancelled', description: 'Extension not charged.', variant: 'warning' });
          },
        },
        theme: {
          color: '#F97316',
        },
      };

      const rzp = new (window as any).Razorpay(rzpOptions);
      rzp.open();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to extend session');
      setExtending(false);
      setExtendStep('');
      toast({ title: 'Extend failed', description: err.response?.data?.message || 'Failed to extend session', variant: 'error' });
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatTime = (dateStr: string) =>
    new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const handlePrintReceipt = (booking: Booking | null) => {
    if (!booking) return;
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) {
      alert('Pop-up blocker is active. Please enable pop-ups to print.');
      return;
    }

    const durationHrs = Math.max(1, Math.round((new Date(booking.endTime).getTime() - new Date(booking.startTime).getTime()) / (1000 * 60 * 60)));

    const htmlContent = `<!DOCTYPE html><html><head><title>ParkIt Receipt - #PK-${booking.id}</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#333;background:#fff;padding:40px;max-width:600px;margin:0 auto;}.header{text-align:center;border-bottom:2px solid #eee;padding-bottom:20px;margin-bottom:30px;}.title{font-size:24px;font-weight:800;color:#F97316;letter-spacing:1px;margin:0 0 5px;}.subtitle{font-size:12px;color:#666;margin:0;}.section{margin-bottom:25px;}.section-title{font-size:10px;font-weight:700;color:#999;text-transform:uppercase;letter-spacing:1px;margin-bottom:10px;}.details-card{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;}.row{display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px;}.label{color:#666;}.value{font-weight:600;color:#111;}.slot-badge{background:#fff7ed;color:#F97316;padding:2px 8px;border-radius:4px;font-family:monospace;font-weight:700;}.time-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;}.time-col{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;}.time-label{font-size:10px;color:#666;font-weight:700;}.time-val{font-size:16px;font-weight:800;color:#F97316;margin-top:4px;}.time-date{font-size:12px;color:#333;margin-top:2px;}.divider{border-top:1px dashed #ccc;margin:15px 0;}.total-row{font-size:18px;font-weight:800;color:#F97316;}.footer{margin-top:50px;text-align:center;font-size:11px;color:#999;border-top:1px solid #eee;padding-top:20px;}</style></head><body><div class="header"><h1 class="title">PARKIT RECEIPT</h1><p class="subtitle">Booking Ref: #PK-${booking.id}</p></div><div class="section"><div class="section-title">Location & Slot</div><div class="details-card"><div class="row"><span class="label">Parking Lot</span><span class="value">${booking.lot?.name}</span></div><div class="row"><span class="label">Address</span><span class="value">${booking.lot?.address}, ${booking.lot?.city}</span></div><div class="row" style="margin-top:12px;padding-top:12px;border-top:1px solid #e5e7eb;"><span class="label">Assigned Slot</span><span class="slot-badge">Slot ${booking.slot?.slotNumber}</span></div></div></div><div class="section"><div class="section-title">Reservation Time</div><div class="time-grid"><div class="time-col"><div class="time-label">CHECK-IN</div><div class="time-val">${formatTime(booking.startTime)}</div><div class="time-date">${formatDate(booking.startTime)}</div></div><div class="time-col"><div class="time-label">CHECK-OUT</div><div class="time-val">${formatTime(booking.endTime)}</div><div class="time-date">${formatDate(booking.endTime)}</div></div></div></div><div class="section"><div class="section-title">Vehicle Details</div><div class="details-card"><div class="row"><span class="label">Vehicle Type</span><span class="value">${booking.vehicleType || 'Sedan'}</span></div>${booking.licensePlate ? `<div class="row"><span class="label">License Plate</span><span class="value" style="text-transform:uppercase;font-family:monospace;">${booking.licensePlate}</span></div>` : ''}</div></div><div class="section"><div class="section-title">Payment Summary</div><div class="details-card"><div class="row"><span class="label">Base Fare (${durationHrs} hrs)</span><span class="value">₹${booking.totalAmount}</span></div><div class="row"><span class="label">Taxes & Fees</span><span class="value">₹0.00</span></div><div class="divider"></div><div class="row total-row"><span style="color:#111;">Total Paid</span><span>₹${booking.totalAmount}</span></div></div></div><div class="footer">Thank you for choosing ParkIt!<br>For queries or support, contact support@parkit.com</div><script>window.onload=function(){window.print();setTimeout(function(){window.close();},500);};</script></body></html>`;
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col">
        <Navbar />
        <div className="flex-1 max-w-6xl mx-auto w-full px-5 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
            ))}
          </div>
          <div className="h-64 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
          <div className="h-64 rounded-2xl border border-white/[0.06] bg-[#14110F] animate-pulse" />
        </div>
      </div>
    );
  }

  const activeBookings = bookings.filter(b => b.status === 'confirmed');
  const pastOrCancelled = bookings.filter(b => b.status !== 'confirmed');

  return (
    <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col pb-16">
      <Navbar />

      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0">
        <div className="absolute left-[-6rem] top-24 h-80 w-80 rounded-full bg-orange-600/[0.05] blur-3xl" />
        <div className="absolute right-[-5rem] top-[24rem] h-96 w-96 rounded-full bg-amber-500/[0.04] blur-3xl" />
      </div>

      {isOfflineMode && (
        <div className="relative bg-amber-500/[0.07] border-b border-amber-500/20 text-amber-300 px-5 py-2.5 text-center text-xs font-medium flex items-center justify-center gap-2 animate-fadeIn">
          <AlertTriangle className="w-3.5 h-3.5" />
          Viewing offline cached data. Some actions may be unavailable.
        </div>
      )}

      {feedback && !error && (
        <div className="relative bg-orange-500/[0.07] border-b border-orange-500/20 text-orange-300 px-5 py-2.5 text-center text-xs font-medium flex items-center justify-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {feedback}
        </div>
      )}

      <main className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 w-full space-y-8 mt-6 relative z-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-medium text-orange-400 mb-3">
            Your reservations
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">My bookings</h1>
          <p className="mt-2 text-stone-400 text-sm sm:text-base">Active sessions, receipts, and extensions in one place.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Active', value: activeBookings.length, color: 'text-emerald-400', dot: 'bg-emerald-500' },
            { label: 'Total', value: bookings.length, color: 'text-stone-50', dot: 'bg-stone-500' },
            { label: 'Cancelled', value: bookings.filter(b => b.status === 'cancelled').length, color: 'text-rose-400', dot: 'bg-rose-500' },
          ].map(stat => (
            <div key={stat.label} className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-5">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
              <div className="relative flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-medium text-stone-500">{stat.label}</div>
                  <div className={`text-3xl font-bold tracking-tight tabular-nums mt-1 ${stat.color}`}>{stat.value}</div>
                </div>
                <div className={`w-2.5 h-2.5 rounded-full ${stat.dot}`} />
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.07] px-4 py-3 flex items-center gap-2.5 text-sm text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <section className="space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-white/[0.06]">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500/20 to-emerald-500/[0.05] border border-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <h2 className="text-base font-semibold text-stone-50">Active passes</h2>
            {activeBookings.length > 0 && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/[0.1] text-emerald-400 border border-emerald-500/20 font-semibold">
                {activeBookings.length}
              </span>
            )}
          </div>

          {activeBookings.length === 0 ? (
            <EmptyStateCard
              className="max-w-md mx-auto"
              icon={
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20">
                  <Ticket className="h-6 w-6 text-orange-400" strokeWidth={1.5} />
                </div>
              }
              title="No active passes"
              description="You don't have any active parking sessions. Book a slot to get started."
              action={
                <Button
                  onClick={() => navigate('/search')}
                  className="bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold px-5 py-2 rounded-full cursor-pointer text-xs shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)]"
                >
                  Find parking
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeBookings.map((booking, i) => {
                const countdown = getCountdownText(booking.startTime, booking.endTime);
                const toneClasses = {
                  emerald: 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-400',
                  rose: 'border-rose-500/20 bg-rose-500/[0.08] text-rose-400',
                  blue: 'border-orange-500/20 bg-orange-500/[0.08] text-orange-400',
                  muted: 'border-white/[0.06] bg-white/[0.02] text-stone-500',
                }[countdown.tone];
                return (
                  <div
                    key={booking.id}
                    onClick={() => setSelectedBookingForReceipt(booking)}
                    className="group relative overflow-hidden cursor-pointer rounded-2xl border border-white/[0.06] bg-[#14110F] p-5 transition-all hover:border-white/[0.12] hover:-translate-y-0.5 animate-fadeIn"
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
                    <div className="relative">
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                            <span className="text-[10px] uppercase tracking-wider font-medium text-stone-500 px-1.5 py-0.5 rounded border border-white/[0.06] bg-white/[0.02]">
                              #{booking.id}
                            </span>
                            <span className={`text-[10px] uppercase tracking-wider font-medium px-2 py-0.5 rounded-full border flex items-center gap-1 tabular-nums ${toneClasses}`}>
                              <Clock className="w-2.5 h-2.5" />
                              {countdown.text}
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-stone-50 truncate group-hover:text-orange-300 transition-colors">{booking.lot?.name}</h3>
                          <p className="text-xs text-stone-500 flex items-center gap-1 mt-1">
                            <MapPin className="w-3 h-3 text-orange-500 shrink-0" />
                            <span className="truncate">{booking.lot?.address}, {booking.lot?.city}</span>
                          </p>
                        </div>
                        <div className="text-center shrink-0">
                          <div className="font-mono text-base font-bold px-3 py-1.5 bg-gradient-to-b from-amber-500 to-orange-600 text-white rounded-lg shadow-[0_0_16px_-4px_rgba(249,115,22,0.5)]">
                            {booking.slot?.slotNumber}
                          </div>
                          <div className="text-[9px] uppercase tracking-wider text-stone-500 font-medium mt-1">Slot</div>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-white/[0.06] my-3" />

                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs text-stone-300">
                          <Calendar className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                          <span className="text-stone-200 font-medium">{formatDate(booking.startTime)}</span>
                          <span className="text-stone-600">·</span>
                          <span className="text-orange-400 font-semibold tabular-nums">{formatTime(booking.startTime)}</span>
                          <span className="text-stone-600">→</span>
                          <span className="text-orange-400 font-semibold tabular-nums">{formatTime(booking.endTime)}</span>
                        </div>
                        <div className="flex justify-between items-center pt-0.5">
                          <span className="text-xs text-stone-500">Paid</span>
                          <span className="text-base font-bold text-stone-50 tabular-nums">₹{booking.totalAmount}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-4">
                        <Button
                          id={`show-qr-${booking.id}`}
                          onClick={(e) => { e.stopPropagation(); setSelectedQR(booking); }}
                          aria-label={`Show QR pass for booking ${booking.id}`}
                          className="bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white flex-1 min-w-[7rem] flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg cursor-pointer shadow-[0_0_16px_-4px_rgba(249,115,22,0.5)]"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          Show pass
                        </Button>

                        {countdown.text !== 'Session ended' && (
                          <Button
                            onClick={(e) => {
                              e.stopPropagation();
                              setExtendBooking(booking);
                              setExtendHours(1);
                            }}
                            aria-label={`Extend booking ${booking.id}`}
                            className="bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-stone-200 font-semibold py-2 text-xs rounded-lg cursor-pointer h-8 px-3"
                          >
                            Extend
                          </Button>
                        )}

                        {confirmCancelId === booking.id ? (
                          <div className="flex items-center gap-1 animate-fadeIn">
                            <Button
                              onClick={(e) => { e.stopPropagation(); handleCancel(booking.id); }}
                              disabled={cancellingId === booking.id}
                              className="text-xs font-semibold py-1.5 px-3 rounded-lg cursor-pointer h-8 bg-rose-500 hover:bg-rose-400 text-white"
                            >
                              {cancellingId === booking.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Confirm'}
                            </Button>
                            <Button
                              onClick={(e) => { e.stopPropagation(); setConfirmCancelId(null); }}
                              variant="outline"
                              className="text-xs py-1.5 px-3 rounded-lg border-white/[0.08] text-stone-400 bg-transparent hover:bg-white/[0.04] hover:text-stone-200 cursor-pointer h-8"
                            >
                              Keep
                            </Button>
                          </div>
                        ) : (
                          <Button
                            id={`cancel-btn-${booking.id}`}
                            onClick={(e) => { e.stopPropagation(); setConfirmCancelId(booking.id); }}
                            variant="outline"
                            aria-label={`Cancel booking ${booking.id}`}
                            className="w-8 h-8 rounded-lg bg-rose-500/[0.08] hover:bg-rose-500/15 text-rose-400 border-rose-500/20 hover:border-rose-500/30 cursor-pointer p-0 flex items-center justify-center"
                            title="Cancel booking"
                          >
                            <XCircle className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {pastOrCancelled.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2 pb-3 border-b border-white/[0.06]">
              <Clock className="w-4 h-4 text-stone-500" />
              <h2 className="text-base font-semibold text-stone-50">History</h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full border border-white/[0.06] bg-white/[0.02] text-stone-500 font-semibold">
                {pastOrCancelled.length}
              </span>
            </div>

            <div className="space-y-2">
              {pastOrCancelled.map(booking => (
                <div
                  key={booking.id}
                  onClick={() => setSelectedBookingForReceipt(booking)}
                  className="group flex items-center justify-between gap-3 p-4 rounded-2xl border border-white/[0.06] bg-[#14110F] cursor-pointer transition-all hover:border-white/[0.12] opacity-60 hover:opacity-100"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 bg-white/[0.03] rounded-lg flex items-center justify-center border border-white/[0.06] shrink-0">
                      <Car className="w-4 h-4 text-stone-500 group-hover:text-orange-400 transition-colors" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-medium text-stone-100 group-hover:text-orange-300 transition-colors truncate text-sm">{booking.lot?.name}</h3>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Slot {booking.slot?.slotNumber} · {formatDate(booking.startTime)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div className="font-semibold text-sm text-stone-100 tabular-nums">₹{booking.totalAmount}</div>
                      <span className={`text-[10px] uppercase font-semibold mt-0.5 tracking-wider rounded-full px-2 py-0.5 ${
                        booking.status === 'cancelled'
                          ? 'text-rose-400 border border-rose-500/20 bg-rose-500/[0.08]'
                          : 'text-stone-500 border border-white/[0.06] bg-white/[0.02]'
                      }`}>
                        {booking.status}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-500 group-hover:text-orange-400 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
      <AppFooter />

      <Dialog open={!!selectedQR} onOpenChange={(open) => { if (!open) setSelectedQR(null); }}>
        <DialogContent className="max-w-sm w-full p-0 text-center border-white/[0.08] bg-[#14110F] text-stone-50 rounded-2xl overflow-hidden">
          <div className="relative px-6 pt-7 pb-4">
            <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 h-32 w-60 rounded-full bg-orange-500/[0.15] blur-3xl" />
            <div className="relative">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-[0_0_24px_-4px_rgba(249,115,22,0.6)]">
                <QrCode className="w-5 h-5 text-white" strokeWidth={2} />
              </div>
              <DialogTitle className="text-lg font-bold text-stone-50 text-center mt-4">Gate access pass</DialogTitle>
              <DialogDescription className="text-xs text-stone-500 text-center mt-1">Scan at barrier for entry/exit</DialogDescription>
            </div>
          </div>

          {selectedQR && (
            <div className="px-6 pb-6 space-y-4">
              {selectedQR.qrCode && (
                <div className="p-3 bg-white rounded-2xl w-fit mx-auto shadow-[0_8px_30px_-8px_rgba(0,0,0,0.5)]">
                  <img id="qr-pass-image" src={selectedQR.qrCode} alt="QR" className="w-52 h-52 object-contain" />
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-1.5">
                {[
                  {
                    label: 'Download',
                    onClick: () => {
                      const link = document.createElement('a');
                      link.href = selectedQR.qrCode!;
                      link.download = `parkit-pass-${selectedQR.id}.png`;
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
                        w.document.write(`<html><head><title>ParkIt Pass #${selectedQR.id}</title></head><body style="text-align:center;font-family:sans-serif;padding:40px;background:#FAFAF9;"><h2>ParkIt Access Pass</h2><img src="${selectedQR.qrCode}" style="width:300px;height:300px;" /><p><strong>Slot:</strong> ${selectedQR.slot?.slotNumber} | <strong>Lot:</strong> ${selectedQR.lot?.name}</p><p>Valid until: ${new Date(selectedQR.endTime).toLocaleString()}</p></body></html>`);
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

              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-left space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-stone-500">Lot</span><span className="font-medium text-stone-100 truncate max-w-[180px]">{selectedQR.lot?.name}</span></div>
                <div className="flex justify-between"><span className="text-stone-500">Slot</span><span className="font-mono font-bold text-orange-400">{selectedQR.slot?.slotNumber}</span></div>
                <div className="flex justify-between"><span className="text-stone-500">Vehicle</span><span className="font-medium text-stone-100">{selectedQR.vehicleType || 'Sedan'}</span></div>
                {selectedQR.licensePlate && (
                  <div className="flex justify-between"><span className="text-stone-500">Plate</span><span className="font-mono font-semibold text-stone-100 uppercase">{selectedQR.licensePlate}</span></div>
                )}
                <div className="flex justify-between"><span className="text-stone-500">Entry</span><span className="font-medium text-stone-100">{formatTime(selectedQR.startTime)}</span></div>
                <div className="flex justify-between"><span className="text-stone-500">Exit by</span><span className="font-medium text-stone-100">{formatTime(selectedQR.endTime)}</span></div>
                <div className="flex justify-between pt-2 border-t border-white/[0.06]"><span className="text-stone-500">Paid</span><span className="font-bold text-stone-50 tabular-nums">₹{selectedQR.totalAmount}</span></div>
              </div>

              <Button onClick={() => setSelectedQR(null)} className="w-full h-11 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-white font-semibold hover:from-amber-400 hover:to-orange-500 cursor-pointer shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)]">
                Done
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedBookingForReceipt} onOpenChange={(open) => { if (!open) setSelectedBookingForReceipt(null); }}>
        <DialogContent className="max-w-md w-full p-0 border-white/[0.08] bg-[#14110F] text-stone-50 rounded-2xl overflow-hidden">
          <div className="relative px-6 pt-6 pb-4 border-b border-white/[0.06]">
            <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 h-32 w-60 rounded-full bg-orange-500/[0.12] blur-3xl" />
            <div className="relative text-center">
              <DialogTitle className="text-lg font-bold text-stone-50 tracking-tight">ParkIt receipt</DialogTitle>
              <DialogDescription className="text-xs text-stone-500 mt-1">Ref: #PK-{selectedBookingForReceipt?.id}</DialogDescription>
            </div>
          </div>

          {selectedBookingForReceipt && (
            <div className="px-6 py-5 space-y-4">
              <div className="flex items-center justify-between p-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/15 border border-orange-500/20 flex items-center justify-center">
                    <Car className="w-3.5 h-3.5 text-orange-400" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-stone-100">ParkIt</div>
                    <div className="text-[10px] text-stone-500 uppercase tracking-wider">Booking receipt</div>
                  </div>
                </div>
                <span className={`text-[10px] uppercase font-semibold rounded-full px-2 py-0.5 ${
                  selectedBookingForReceipt.status === 'confirmed'
                    ? 'text-emerald-400 border border-emerald-500/20 bg-emerald-500/[0.08]'
                    : selectedBookingForReceipt.status === 'cancelled'
                    ? 'text-rose-400 border border-rose-500/20 bg-rose-500/[0.08]'
                    : 'text-amber-400 border border-amber-500/20 bg-amber-500/[0.08]'
                }`}>
                  {selectedBookingForReceipt.status}
                </span>
              </div>

              {selectedBookingForReceipt.status === 'confirmed' && (() => {
                const countdown = getCountdownText(selectedBookingForReceipt.startTime, selectedBookingForReceipt.endTime);
                const toneClasses = {
                  emerald: 'border-emerald-500/20 bg-emerald-500/[0.05] text-emerald-400',
                  rose: 'border-rose-500/20 bg-rose-500/[0.05] text-rose-400',
                  blue: 'border-orange-500/20 bg-orange-500/[0.05] text-orange-400',
                  muted: 'border-white/[0.06] bg-white/[0.02] text-stone-500',
                }[countdown.tone];
                return (
                  <div className={`px-3 py-2.5 rounded-xl border text-center text-xs font-semibold flex items-center justify-center gap-1.5 tabular-nums ${toneClasses}`}>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{countdown.text}</span>
                  </div>
                );
              })()}

              <div>
                <div className="text-[10px] text-stone-500 font-semibold uppercase tracking-wider mb-1.5">Location & slot</div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-2">
                  <div className="font-semibold text-stone-50 text-sm">{selectedBookingForReceipt.lot?.name}</div>
                  <p className="text-xs text-stone-500 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-orange-500 shrink-0" />
                    {selectedBookingForReceipt.lot?.address}, {selectedBookingForReceipt.lot?.city}
                  </p>
                  <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06] mt-1">
                    <span className="text-xs text-stone-500">Slot</span>
                    <span className="font-mono text-sm font-bold text-orange-400 px-2.5 py-0.5 bg-orange-500/[0.08] border border-orange-500/20 rounded-md">
                      {selectedBookingForReceipt.slot?.slotNumber}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[10px] text-stone-500 font-semibold uppercase tracking-wider mb-1.5">Time</div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-stone-500 block font-semibold">Check-in</span>
                    <span className="text-xs text-stone-100 font-semibold block mt-0.5">{formatDate(selectedBookingForReceipt.startTime)}</span>
                    <span className="text-sm text-orange-400 font-bold block mt-0.5 tabular-nums">{formatTime(selectedBookingForReceipt.startTime)}</span>
                  </div>
                  <div className="border-l border-white/[0.06] pl-3">
                    <span className="text-[10px] uppercase tracking-wider text-stone-500 block font-semibold">Check-out</span>
                    <span className="text-xs text-stone-100 font-semibold block mt-0.5">{formatDate(selectedBookingForReceipt.endTime)}</span>
                    <span className="text-sm text-orange-400 font-bold block mt-0.5 tabular-nums">{formatTime(selectedBookingForReceipt.endTime)}</span>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[10px] text-stone-500 font-semibold uppercase tracking-wider mb-1.5">Vehicle</div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-1.5">
                  <div className="flex justify-between items-center text-xs text-stone-500">
                    <span>Type</span>
                    <span className="font-medium text-stone-100">{selectedBookingForReceipt.vehicleType || 'Sedan'}</span>
                  </div>
                  {selectedBookingForReceipt.licensePlate && (
                    <div className="flex justify-between items-center text-xs text-stone-500">
                      <span>Plate</span>
                      <span className="font-mono font-semibold text-stone-100 uppercase">{selectedBookingForReceipt.licensePlate}</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[10px] text-stone-500 font-semibold uppercase tracking-wider mb-1.5">Payment</div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-1.5">
                  <div className="flex justify-between text-xs text-stone-500">
                    <span>Fare ({Math.max(1, Math.round((new Date(selectedBookingForReceipt.endTime).getTime() - new Date(selectedBookingForReceipt.startTime).getTime()) / (1000 * 60 * 60)))} hrs)</span>
                    <span className="text-stone-200 tabular-nums">₹{selectedBookingForReceipt.totalAmount}</span>
                  </div>
                  <div className="flex justify-between text-xs text-stone-500">
                    <span>Taxes</span>
                    <span className="text-stone-200 tabular-nums">₹0.00</span>
                  </div>
                  <div className="border-t border-dashed border-white/[0.06] my-1.5 pt-1.5 flex justify-between items-center">
                    <span className="text-xs font-semibold text-stone-100">Total</span>
                    <span className="text-lg font-bold text-stone-50 tabular-nums">₹{selectedBookingForReceipt.totalAmount}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="px-6 py-4 border-t border-white/[0.06] flex flex-col sm:flex-row gap-2">
            {selectedBookingForReceipt?.lot?.id && (
              <Button
                variant="outline"
                onClick={() => {
                  const lotId = selectedBookingForReceipt.lot?.id;
                  setSelectedBookingForReceipt(null);
                  if (lotId) navigate(`/lot/${lotId}`);
                }}
                className="flex-1 py-2.5 rounded-full border-white/[0.08] bg-white/[0.02] text-stone-200 hover:bg-white/[0.05] cursor-pointer text-xs gap-1.5"
              >
                <Car className="w-3.5 h-3.5" />
                View lot
              </Button>
            )}
            <Button
              onClick={() => handlePrintReceipt(selectedBookingForReceipt)}
              className="flex-1 py-2.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold cursor-pointer text-xs gap-1.5 shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)]"
            >
              <Download className="w-3.5 h-3.5" />
              Print receipt
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!extendBooking} onOpenChange={(open) => { if (!open) setExtendBooking(null); }}>
        <DialogContent className="max-w-sm w-full p-0 border-white/[0.08] bg-[#14110F] text-stone-50 rounded-2xl overflow-hidden">
          <div className="relative px-6 pt-6 pb-4 border-b border-white/[0.06]">
            <div className="relative text-center">
              <DialogTitle className="text-base font-bold text-stone-50 tracking-tight">Extend reservation</DialogTitle>
              <DialogDescription className="text-xs text-stone-500 mt-1">Slot {extendBooking?.slot?.slotNumber} · {extendBooking?.lot?.name}</DialogDescription>
            </div>
          </div>

          {extendBooking && (
            <div className="px-6 py-5 space-y-4 text-sm">
              <div className="p-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02] flex justify-between items-center">
                <div>
                  <div className="text-[10px] text-stone-500 uppercase tracking-wider font-semibold">Current checkout</div>
                  <div className="text-stone-100 font-semibold mt-0.5 text-sm">
                    {formatDate(extendBooking.endTime)} @ {formatTime(extendBooking.endTime)}
                  </div>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-500/[0.08] text-orange-400 border border-orange-500/20 font-medium">
                  ₹{extendBooking.lot?.pricePerHour}/hr
                </span>
              </div>

              <div>
                <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1.5 block">
                  Add hours
                </label>
                <select
                  value={extendHours}
                  onChange={e => setExtendHours(parseInt(e.target.value))}
                  className="w-full bg-[#0F0D0B] border border-white/[0.06] text-stone-100 rounded-lg h-10 px-3 text-sm focus:outline-none focus:border-orange-500/50 cursor-pointer"
                >
                  {[1, 2, 3, 4].map(h => (
                    <option key={h} value={h}>+{h} hour{h > 1 ? 's' : ''}</option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-1.5">
                <div className="flex justify-between items-center text-xs text-stone-400">
                  <span>Rate ({extendHours} hrs)</span>
                  <span className="text-stone-100 tabular-nums">₹{extendBooking.lot?.pricePerHour || 50}/hr</span>
                </div>
                <div className="border-t border-dashed border-white/[0.06] my-1.5 pt-1.5 flex justify-between items-center">
                  <span className="text-xs font-semibold text-stone-100">Total</span>
                  <span className="text-lg font-bold text-stone-50 tabular-nums">
                    ₹{extendHours * (extendBooking.lot?.pricePerHour || 50)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="px-6 py-4 border-t border-white/[0.06] flex flex-col sm:flex-row gap-2">
            <Button
              onClick={handleExtendBooking}
              disabled={extending}
              className="flex-1 py-2.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold cursor-pointer text-xs gap-1.5 shadow-[0_0_20px_-5px_rgba(249,115,22,0.5)]"
            >
              {extending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> {extendStep || 'Processing…'}</> : 'Pay & extend'}
            </Button>
            <Button
              variant="outline"
              onClick={() => setExtendBooking(null)}
              className="flex-1 py-2.5 rounded-full border-white/[0.08] bg-white/[0.02] text-stone-200 hover:bg-white/[0.05] cursor-pointer text-xs"
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MyBookings;
