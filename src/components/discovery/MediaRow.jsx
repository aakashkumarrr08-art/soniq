import React, { useRef, useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DiscoveryTrackCard } from './DiscoveryTrackCard';

export const MediaRow = ({
  title,
  subtitle,
  tracks = [],
  icon: Icon = null,
  badge = null,
  onSeeAll = null,
  seeAllLabel = "See all"
}) => {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
    }
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, [tracks]);

  const scroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = scrollRef.current.clientWidth * 0.75;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
      setTimeout(checkScroll, 350);
    }
  };

  if (!tracks || tracks.length === 0) return null;

  return (
    <section className="mb-8 relative group/row">
      {/* Row Header */}
      <div className="flex items-end justify-between mb-3 px-1">
        <div>
          <div className="flex items-center gap-2">
            {Icon && <Icon className="w-5 h-5 text-[#1ed760]" />}
            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight hover:underline cursor-pointer">
              {title}
            </h3>
            {badge && (
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-vasufy-subdued border border-white/5">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs sm:text-sm text-vasufy-subdued mt-0.5 font-medium">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onSeeAll && (
            <button
              onClick={onSeeAll}
              className="text-xs sm:text-sm font-semibold text-vasufy-subdued hover:text-white transition-colors hover:underline mr-1"
            >
              {seeAllLabel}
            </button>
          )}

          {/* Desktop Left / Right Navigation Chevrons */}
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              onClick={() => scroll('left')}
              disabled={!canScrollLeft}
              title="Previous"
              className={`w-7 h-7 rounded-full flex items-center justify-center bg-black/60 hover:bg-black/90 text-white transition-all border border-white/10 ${
                !canScrollLeft ? 'opacity-30 cursor-not-allowed' : 'hover:scale-105 active:scale-95'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => scroll('right')}
              disabled={!canScrollRight}
              title="Next"
              className={`w-7 h-7 rounded-full flex items-center justify-center bg-black/60 hover:bg-black/90 text-white transition-all border border-white/10 ${
                !canScrollRight ? 'opacity-30 cursor-not-allowed' : 'hover:scale-105 active:scale-95'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Scrollable Track List */}
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className="flex gap-4 overflow-x-auto scrollbar-none pb-2 pt-1 px-1 -mx-1 scroll-smooth"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {tracks.map((track) => (
          <DiscoveryTrackCard
            key={track.id || track._id || track.youtubeVideoId}
            track={track}
            queue={tracks}
          />
        ))}
      </div>
    </section>
  );
};
