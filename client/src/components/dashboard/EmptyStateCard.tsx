import React from 'react';

type EmptyStateCardProps = {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
};

const EmptyStateCard: React.FC<EmptyStateCardProps> = ({ icon, title, description, action, className = '' }) => {
  return (
    <div className={`p-10 text-center space-y-4 border border-dashed border-white/[0.08] bg-white/[0.01] rounded-2xl ${className}`}>
      {icon ? <div className="mx-auto w-fit">{icon}</div> : null}
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-stone-50">{title}</h3>
        {description ? <p className="text-stone-500 text-xs leading-relaxed max-w-sm mx-auto">{description}</p> : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
};

export default EmptyStateCard;
