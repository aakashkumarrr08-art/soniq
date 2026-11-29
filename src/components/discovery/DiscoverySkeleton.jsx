import React from 'react';

export const DiscoverySkeleton = () => {
  return (
    <div className="space-y-8 animate-pulse px-1">
      {/* Greeting Skeleton */}
      <div className="space-y-4">
        <div className="h-8 w-48 bg-white/10 rounded-lg" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-16 bg-white/5 rounded-lg flex items-center p-2 gap-3">
              <div className="w-12 h-12 bg-white/10 rounded" />
              <div className="space-y-2 flex-1">
                <div className="h-3 w-3/4 bg-white/10 rounded" />
                <div className="h-2 w-1/2 bg-white/10 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Rows Skeletons */}
      {[...Array(3)].map((_, row) => (
        <div key={row} className="space-y-3">
          <div className="flex justify-between items-center">
            <div className="h-6 w-56 bg-white/10 rounded" />
            <div className="h-4 w-16 bg-white/10 rounded" />
          </div>
          <div className="flex gap-4 overflow-hidden">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="w-[180px] shrink-0 space-y-3 p-3 bg-white/5 rounded-2xl">
                <div className="aspect-square bg-white/10 rounded-xl" />
                <div className="h-4 w-3/4 bg-white/10 rounded" />
                <div className="h-3 w-1/2 bg-white/10 rounded" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
