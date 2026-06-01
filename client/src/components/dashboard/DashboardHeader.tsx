import React from 'react';

type DashboardHeaderProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
  statusText?: string;
  statusDotClassName?: string;
  badges?: { label: string; className?: string }[];
  actions?: React.ReactNode;
  meta?: React.ReactNode;
};

const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  icon,
  title,
  description,
  statusText,
  statusDotClassName = 'bg-stone-500',
  badges = [],
  actions,
  meta,
}) => {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-6 md:p-8">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
      <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-orange-500/[0.06] blur-3xl" />

      <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 mb-2">
            {icon}
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-50 tracking-tight">{title}</h1>
          </div>
          <p className="text-sm text-stone-400 max-w-xl leading-relaxed">{description}</p>
          {statusText && (
            <div className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-1 text-xs text-stone-300">
              <span className={`w-1.5 h-1.5 rounded-full ${statusDotClassName}`} />
              {statusText}
            </div>
          )}
          {badges.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {badges.map((badge) => (
                <span
                  key={badge.label}
                  className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${badge.className}`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
          )}
          {meta}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
    </div>
  );
};

export default DashboardHeader;
