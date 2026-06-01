import React from 'react';

type DataSectionCardProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  headerClassName?: string;
  titleClassName?: string;
  bodyClassName?: string;
  gradient?: 'none' | 'top' | 'diagonal';
};

const DataSectionCard: React.FC<DataSectionCardProps> = ({
  title,
  description,
  icon,
  actions,
  children,
  className = '',
  headerClassName = '',
  titleClassName = '',
  bodyClassName = '',
  gradient = 'top',
}) => {
  const gradientClass =
    gradient === 'none'
      ? ''
      : gradient === 'diagonal'
        ? 'bg-gradient-to-br from-white/[0.02] to-transparent'
        : 'bg-gradient-to-b from-white/[0.02] to-transparent';

  return (
    <section className={`relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-6 ${className}`}>
      {gradient !== 'none' && <div className={`pointer-events-none absolute inset-0 ${gradientClass}`} />}
      <div className={`relative ${headerClassName}`}>
        {(title || actions) && (
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <div className={`text-base font-semibold text-stone-50 flex items-center gap-2 ${titleClassName}`}>
                {icon}
                {title}
              </div>
              {description ? <p className="text-xs text-stone-500 mt-1 leading-relaxed">{description}</p> : null}
            </div>
            {actions}
          </div>
        )}
        <div className={bodyClassName}>{children}</div>
      </div>
    </section>
  );
};

export default DataSectionCard;
