import React, { useEffect, useMemo, useState } from 'react';
import type { Slot } from '../types';
import { formatCountdown } from '../utils/time';

interface Props {
  slots: Slot[];
  selectedSlotId: number | null;
  onSelectSlot: (slot: Slot) => void;
  isOwnerMode?: boolean;
  isConnected: boolean;
  conflictNotice?: string;
}

const FloorPlanGrid: React.FC<Props> = ({
  slots,
  selectedSlotId,
  onSelectSlot,
  isOwnerMode = false,
  isConnected,
  conflictNotice,
}) => {
  const floors = useMemo(() => {
    const uniq = Array.from(new Set(slots.map((s) => s.floor || 'B1'))).sort();
    return uniq.length ? uniq : ['B1'];
  }, [slots]);

  const [selectedFloor, setSelectedFloor] = useState<string>('B1');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeFloor = floors.includes(selectedFloor) ? selectedFloor : floors[0] || 'B1';

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const floorSlots = useMemo(
    () => slots.filter((s) => (s.floor || 'B1') === activeFloor),
    [slots, activeFloor]
  );

  const midpoint = Math.ceil(floorSlots.length / 2);
  const topRow = floorSlots.slice(0, midpoint);
  const bottomRow = floorSlots.slice(midpoint);

  const renderBay = (slot: Slot) => {
    const isSelected = slot.id === selectedSlotId;
    const isEv = slot.slotType === 'EV_22KW';
    const isMaint = slot.availabilityState === 'MAINTENANCE';
    const isHeld = slot.availabilityState === 'HELD';
    const isOccupied = slot.availabilityState === 'OCCUPIED';
    const isFree = slot.availabilityState === 'FREE';
    const canClick = isFree || isOwnerMode;

    const shortCode = slot.slotNumber.includes('-')
      ? slot.slotNumber.split('-')[1]
      : slot.slotNumber;

    const holdTimer =
      isHeld && slot.holdExpiresAt ? formatCountdown(slot.holdExpiresAt, nowMs) : null;

    let cardClasses =
      'bg-white text-[#0A0B0D] ring-1 ring-[#0A0B0D]/[0.08] hover:ring-[#0D9468]/60 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-14px_rgba(10,11,13,0.16)]';
    if (isSelected) {
      cardClasses =
        'bg-[#0A0B0D] text-[#FAF9F6] ring-2 ring-[#E5A910] shadow-[0_16px_34px_-12px_rgba(10,11,13,0.4)] -translate-y-0.5';
    } else if (isEv && isFree) {
      cardClasses =
        'bg-[#13151A] text-[#FAF9F6] ring-1 ring-white/10 hover:ring-[#E5A910]/60 hover:-translate-y-0.5';
    } else if (isHeld) {
      cardClasses = 'bg-[#FEF3C7]/70 text-[#92400E] ring-1 ring-[#D97706]/30';
    } else if (isOccupied) {
      cardClasses = 'bg-[#F2F0EB] text-[#828690] ring-1 ring-[#0A0B0D]/[0.05]';
    } else if (isMaint) {
      cardClasses = 'bg-[#FAF9F6] text-[#828690] ring-1 ring-dashed ring-[#0A0B0D]/15';
    }

    return (
      <button
        key={slot.id}
        id={`slot-btn-${slot.id}`}
        type="button"
        disabled={!canClick}
        onClick={() => canClick && onSelectSlot(slot)}
        className={`relative h-[126px] p-3.5 rounded-2xl flex flex-col justify-between text-left spring-transition ${cardClasses} ${
          canClick ? 'cursor-pointer active:scale-[0.98]' : 'cursor-not-allowed opacity-80'
        }`}
      >
        <div className="flex items-center justify-between w-full">
          <span className="font-semibold text-[22px] tracking-[-0.03em] leading-none">
            {shortCode}
          </span>
          {isSelected ? (
            <span className="px-2 py-0.5 rounded-full bg-[#E5A910] text-[#0A0B0D] font-mono-tech text-[9px] font-semibold uppercase tracking-wider">
              Yours
            </span>
          ) : isEv && isFree ? (
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[#E5A910] font-mono-tech text-[9px] font-medium">
              22kW
            </span>
          ) : isHeld && holdTimer ? (
            <span className="font-mono-tech text-[10px] font-semibold text-[#D97706]">
              {holdTimer.text}
            </span>
          ) : isMaint ? (
            <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#828690]">
              Off
            </span>
          ) : (
            <span
              className={`w-2 h-2 rounded-full ${
                isFree ? 'bg-[#0D9468]' : 'bg-[#CBD0D8]'
              }`}
            />
          )}
        </div>

        <div className="flex flex-col gap-0.5">
          <span
            className={`font-mono-tech text-[10px] font-medium uppercase tracking-[0.06em] ${
              isSelected
                ? 'text-[#E5A910]'
                : isEv && isFree
                ? 'text-[#2DD4A0]'
                : isFree
                ? 'text-[#0D9468]'
                : isHeld
                ? 'text-[#92400E]'
                : 'text-[#828690]'
            }`}
          >
            {isSelected
              ? 'Selected'
              : isFree
              ? slot.slotType === 'ACCESSIBLE'
                ? 'Open · ADA'
                : 'Open'
              : isHeld
              ? 'Held lock'
              : isMaint
              ? 'Maint'
              : 'Taken'}
          </span>
          <span
            className={`font-mono-tech text-[10px] ${
              isSelected
                ? 'text-white/80'
                : isEv && isFree
                ? 'text-[#9A9FA8]'
                : 'text-[#6A6E78]'
            }`}
          >
            {isMaint
              ? 'Unavailable'
              : isHeld
              ? 'In checkout'
              : isOccupied && slot.occupiedUntil
              ? `Until ${new Date(slot.occupiedUntil).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                })}`
              : `₹${slot.hourlyPrice}/hr`}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.08]">
          {floors.map((floor) => {
            const count = slots.filter(
              (s) => (s.floor || 'B1') === floor && s.availabilityState === 'FREE'
            ).length;
            const active = floor === activeFloor;
            return (
              <button
                key={floor}
                type="button"
                onClick={() => setSelectedFloor(floor)}
                className={`px-4 py-1.5 rounded-full font-mono-tech text-[11px] font-medium spring-transition cursor-pointer ${
                  active
                    ? 'bg-[#0A0B0D] text-[#FAF9F6]'
                    : 'text-[#555861] hover:text-[#0A0B0D] hover:bg-[#FAF9F6]'
                }`}
              >
                Level {floor} ({count} open)
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3.5 font-mono-tech text-[10px] text-[#555861]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0D9468]" /> Open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0A0B0D] ring-1 ring-[#E5A910]" /> Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D97706]" /> 5m hold
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#CBD0D8]" /> Taken
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ring-1 font-medium ${
              isConnected
                ? 'bg-[#E6F7F0] ring-[#0D9468]/20 text-[#0A6E4E]'
                : 'bg-[#FEF3C7] ring-[#D97706]/25 text-[#92400E]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isConnected ? 'bg-[#0D9468]' : 'bg-[#D97706]'
              }`}
            />
            {isConnected ? 'Live sync' : 'Reconnecting'}
          </span>
        </div>
      </div>

      {conflictNotice && (
        <div className="px-4 py-3 rounded-2xl bg-[#FEE2E2]/80 ring-1 ring-[#DC2626]/25 font-mono-tech text-xs font-medium text-[#B91C1C]">
          {conflictNotice}
        </div>
      )}

      <div className="bezel-light">
        <div className="bezel-light-core p-5 md:p-7 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#0A0B0D]/[0.07]">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0A0B0D] text-[#FAF9F6] font-mono-tech text-[10px] font-medium uppercase tracking-[0.12em]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5A910]" />
              Entry barrier · QR scan →
            </span>
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#828690]">
              Level {activeFloor} · Time-interval availability
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#828690]">
              Zone {topRow[0]?.zone || 'A'} · Upper bays
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {topRow.map(renderBay)}
            </div>
          </div>

          <div className="flex items-center justify-between px-5 py-3 rounded-full bg-[#F2F0EB] font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#555861]">
            <span className="font-semibold text-[#0A0B0D]">Drive lane {activeFloor} →</span>
            <span className="text-[#828690] hidden sm:inline">One way · Max 10 km/h</span>
            <span>Exit ramp →</span>
          </div>

          {bottomRow.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#828690]">
                EV fast charging (22kW) &amp; lower bays
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {bottomRow.map(renderBay)}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#0A0B0D]/[0.06] font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#828690]">
            <span>Elevator · Main lobby exit</span>
            <span>Exit barrier →</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FloorPlanGrid;
