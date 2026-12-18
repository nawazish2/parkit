import React from 'react';
import type { BookingStatus } from '../types';

const STATUS_MAP: Record<BookingStatus, { label: string; dot: string; className: string }> = {
  HELD: {
    label: '5m Hold',
    dot: 'bg-[#D97706]',
    className: 'bg-[#FEF3C7]/80 text-[#92400E] ring-[#D97706]/25',
  },
  CONFIRMED: {
    label: 'Confirmed',
    dot: 'bg-[#0D9468]',
    className: 'bg-[#E6F7F0] text-[#0A6E4E] ring-[#0D9468]/20',
  },
  CHECKED_IN: {
    label: 'In Garage',
    dot: 'bg-[#E5A910]',
    className: 'bg-[#0A0B0D] text-[#FAF9F6] ring-[#0A0B0D]/20',
  },
  COMPLETED: {
    label: 'Completed',
    dot: 'bg-[#828690]',
    className: 'bg-[#F2F0EB] text-[#555861] ring-[#0A0B0D]/10',
  },
  EXPIRED: {
    label: 'Expired',
    dot: 'bg-[#D97706]',
    className: 'bg-[#FEF3C7]/70 text-[#92400E] ring-[#D97706]/20',
  },
  CANCELLED: {
    label: 'Cancelled',
    dot: 'bg-[#DC2626]',
    className: 'bg-[#FEE2E2]/80 text-[#B91C1C] ring-[#DC2626]/20',
  },
};

export const StatusPill: React.FC<{ status: BookingStatus; suffix?: string }> = ({ status, suffix }) => {
  const cfg = STATUS_MAP[status] || STATUS_MAP.CONFIRMED;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ring-1 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.06em] ${cfg.className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
      {suffix ? ` · ${suffix}` : ''}
    </span>
  );
};
