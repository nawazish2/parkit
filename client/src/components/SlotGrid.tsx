import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { Car, XCircle, Loader2, Wifi, WifiOff, RefreshCw, AlertTriangle } from 'lucide-react';
import api from '../api/axios';
import type { Slot } from '../types';

interface Props {
  lotId: number;
  selectedSlot: Slot | null;
  onSelectSlot: (slot: Slot) => void;
  isOwner?: boolean;
  onConflict?: () => void;
}

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001';

const SlotGrid: React.FC<Props> = ({ lotId, selectedSlot, onSelectSlot, isOwner = false, onConflict }) => {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [conflictSlotId, setConflictSlotId] = useState<number | null>(null);

  const fetchSlots = async () => {
    try {
      const res = await api.get(`/slots/lot/${lotId}`);
      setSlots(res.data);
      setConflictSlotId(null);
    } catch (err) {
      console.error('Failed to fetch slots', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSlots();

    const socket = io(SOCKET_URL, {
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('joinLot', lotId);
    });

    socket.on('reconnect', () => {
      socket.emit('joinLot', lotId);
      fetchSlots();
    });

    socket.on('slotUpdate', ({ slotId: updatedSlotId, isAvailable }) => {
      setSlots(prevSlots =>
        prevSlots.map(slot =>
          slot.id === updatedSlotId ? { ...slot, isAvailable } : slot
        )
      );

      if (selectedSlot && updatedSlotId === selectedSlot.id && !isAvailable && !isOwner) {
        setConflictSlotId(updatedSlotId);
        onConflict?.();
        onSelectSlot(null as any);
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    return () => {
      socket.emit('leaveLot', lotId);
      socket.disconnect();
    };
  }, [lotId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-[#14110F] border border-white/[0.06] rounded-2xl min-h-[300px]">
        <Loader2 className="w-7 h-7 text-orange-500 animate-spin mb-3" />
        <p className="text-stone-500 text-sm">Loading live grid…</p>
      </div>
    );
  }

  const availableCount = slots.filter(s => s.isAvailable).length;
  const occupiedCount = slots.length - availableCount;
  const occupancyPct = slots.length > 0 ? Math.round((occupiedCount / slots.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-white/[0.06] bg-[#14110F]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-orange-500/20 flex items-center justify-center">
            <Car className="w-4 h-4 text-orange-400" strokeWidth={2} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-stone-50">Live availability</h3>
            <p className="text-xs text-stone-500 mt-0.5">
              <span className="text-emerald-400 font-medium">{availableCount}</span> available ·{' '}
              <span className="text-stone-400 font-medium">{occupiedCount}</span> occupied
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs flex-wrap">
          <div className="flex items-center gap-1.5 px-2 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span className="text-stone-400">Free</span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-stone-500" />
            <span className="text-stone-400">Taken</span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500" />
            <span className="text-stone-400">Selected</span>
          </div>
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-medium ${
            isConnected
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
          }`}>
            {isConnected
              ? <><Wifi className="w-3 h-3" /> Live</>
              : <><WifiOff className="w-3 h-3" /> Reconnecting</>
            }
          </div>
          <button
            onClick={fetchSlots}
            className="w-7 h-7 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-stone-400 hover:text-stone-100 transition-colors flex items-center justify-center"
            title="Refresh slots"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {conflictSlotId && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-xs text-rose-300 animate-fadeIn">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          That slot was just taken. Please pick another one.
        </div>
      )}

      <div className="p-3 flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#0F0D0B]">
        <span className="text-xs text-stone-500 font-medium shrink-0">Occupancy</span>
        <div className="flex-1 h-1 bg-white/[0.04] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-amber-500 to-orange-500"
            style={{ width: `${occupancyPct}%` }}
          />
        </div>
        <span className="text-xs font-semibold text-stone-100 shrink-0 tabular-nums">{occupancyPct}%</span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-5 gap-2 p-3 rounded-2xl border border-white/[0.06] bg-[#0A0807]">
        {slots.map(slot => {
          const isSelected = selectedSlot?.id === slot.id;
          return (
            <button
              key={slot.id}
              id={`slot-btn-${slot.id}`}
              onClick={() => {
                if ((slot.isAvailable || isOwner)) {
                  setConflictSlotId(null);
                  onSelectSlot(slot);
                }
              }}
              disabled={!slot.isAvailable && !isOwner}
              className={`relative h-24 rounded-xl p-2.5 flex flex-col items-center justify-between transition-all border ${
                isSelected
                  ? 'bg-gradient-to-br from-amber-500/15 to-orange-500/15 border-orange-500/50 text-stone-50 shadow-[0_0_0_3px_rgba(249,115,22,0.15)]'
                  : !slot.isAvailable
                  ? `bg-white/[0.01] border-white/[0.04] text-stone-600 ${isOwner ? 'cursor-pointer hover:border-white/[0.08]' : 'cursor-not-allowed'}`
                  : 'bg-white/[0.02] border-white/[0.06] hover:border-orange-500/30 hover:bg-white/[0.04] text-stone-300 cursor-pointer'
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <span className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                  isSelected ? 'bg-orange-500/20 text-orange-300' : 'bg-white/[0.04] text-stone-500'
                }`}>
                  {slot.slotNumber}
                </span>
                {slot.isAvailable ? (
                  isSelected
                    ? <div className="w-2 h-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500" />
                    : <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/70" />
                ) : (
                  <XCircle className="w-3 h-3 text-stone-600" strokeWidth={2.5} />
                )}
              </div>

              <Car
                className={`w-6 h-7 transition-colors ${
                  isSelected ? 'text-orange-400' : !slot.isAvailable ? 'text-stone-700' : 'text-stone-500'
                }`}
                strokeWidth={1.5}
              />

              <span className={`text-[9px] font-medium tracking-wide uppercase ${
                isSelected ? 'text-orange-300' : !slot.isAvailable ? 'text-stone-600' : 'text-stone-500'
              }`}>
                {slot.isAvailable ? (isSelected ? 'Selected' : 'Free') : 'Taken'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SlotGrid;
