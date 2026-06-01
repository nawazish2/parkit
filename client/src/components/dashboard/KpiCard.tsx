import React from 'react';

type KpiCardProps = {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  iconClassName: string;
  valueClassName: string;
  subtext?: string;
  onClick?: () => void;
  pulse?: boolean;
};

const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  icon,
  iconClassName,
  valueClassName,
  subtext,
  onClick,
  pulse = false,
}) => {
  const isClickable = !!onClick;

  return (
    <div
      onClick={onClick}
      className={`group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-5 transition-all ${
        isClickable ? 'cursor-pointer hover:border-white/[0.12] hover:-translate-y-0.5' : ''
      } ${pulse ? 'ring-1 ring-orange-500/30' : ''}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
      <div className="relative flex flex-col gap-3">
        <div className="flex justify-between items-start">
          <span className="text-xs font-medium text-stone-500 uppercase tracking-wider">{label}</span>
          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center relative ${iconClassName}`}>
            {icon}
            {pulse && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-orange-500 rounded-full animate-pulseGlow" />}
          </div>
        </div>
        <div>
          <div className={`text-2xl font-bold tracking-tight tabular-nums ${valueClassName}`}>{value}</div>
          {subtext && <div className="text-xs text-stone-500 mt-1 leading-relaxed">{subtext}</div>}
        </div>
      </div>
    </div>
  );
};

export default KpiCard;
