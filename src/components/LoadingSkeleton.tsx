import React from 'react';

export const LoadingSkeleton: React.FC = () => {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading dashboard view">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex justify-between items-start">
              <div className="space-y-2 w-2/3">
                <div className="h-3 w-24 rounded skeleton-shimmer" />
                <div className="h-7 w-20 rounded skeleton-shimmer" />
              </div>
              <div className="h-10 w-10 rounded-xl skeleton-shimmer" />
            </div>
            <div className="h-4 w-32 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-card rounded-2xl p-6 h-80 flex flex-col justify-between">
          <div className="h-5 w-48 rounded skeleton-shimmer" />
          <div className="h-56 w-full rounded-xl skeleton-shimmer" />
        </div>
        <div className="glass-card rounded-2xl p-6 h-80 flex flex-col justify-between">
          <div className="h-5 w-40 rounded skeleton-shimmer" />
          <div className="h-56 w-full rounded-xl skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
};
