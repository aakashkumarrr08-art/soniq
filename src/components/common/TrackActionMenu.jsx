import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MoreVertical, ListPlus, ListVideo, Heart, Check } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';

/**
 * Accessible Three-Dot Action Menu for Songs/Tracks
 * Provides immediate discoverability for:
 * 1. Add to Queue
 * 2. Play Next
 * 3. Save to Liked / Remove from Liked
 * 
 * Works consistently across desktop, tablet, and mobile touchscreens.
 */
export const TrackActionMenu = ({
  track,
  size = 'md',
  align = 'right',
  direction = 'down',
  className = '',
  buttonClassName = ''
}) => {
  const { addToQueue, playNext, toggleLike, isLiked } = usePlayer();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  const trackId = track?.id || track?._id;
  const liked = isLiked ? isLiked(trackId) : false;

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target) &&
          triggerRef.current && !triggerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleTriggerClick = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();
    setIsOpen((prev) => !prev);
  }, []);

  const handleAction = useCallback((actionFn) => (e) => {
    e.stopPropagation();
    e.preventDefault();
    actionFn(track);
    setIsOpen(false);
  }, [track]);

  const handleLikeAction = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();
    if (typeof toggleLike === 'function' && trackId) {
      toggleLike(trackId);
    }
    setIsOpen(false);
  }, [toggleLike, trackId]);

  if (!track) return null;

  const btnDimensions = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8 sm:w-9 sm:h-9';
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div className={`relative inline-block text-left ${className}`} ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleTriggerClick}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label={`More actions for ${track.title || 'track'}`}
        title="More actions"
        className={`${btnDimensions} rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:bg-white/10 active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-vasufy-primary/50 cursor-pointer ${buttonClassName}`}
      >
        <MoreVertical className={`${iconSize} shrink-0`} />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          aria-labelledby="track-actions-menu"
          className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-1.5'
          } z-50 w-48 rounded-xl bg-vasufy-surface/98 backdrop-blur-2xl border border-white/10 shadow-2xl p-1 animate-in fade-in zoom-in-95 duration-150 select-none`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Action 1: Add to Queue */}
          <button
            type="button"
            role="menuitem"
            onClick={handleAction(addToQueue)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-white/90 hover:text-vasufy-primary hover:bg-white/10 transition-colors cursor-pointer group text-left"
          >
            <ListPlus className="w-4 h-4 text-vasufy-subdued group-hover:text-vasufy-primary transition-colors shrink-0" />
            <span className="flex-1 truncate">Add to Queue</span>
          </button>

          {/* Action 2: Play Next */}
          <button
            type="button"
            role="menuitem"
            onClick={handleAction(playNext)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-white/90 hover:text-emerald-400 hover:bg-white/10 transition-colors cursor-pointer group text-left"
          >
            <ListVideo className="w-4 h-4 text-vasufy-subdued group-hover:text-emerald-400 transition-colors shrink-0" />
            <span className="flex-1 truncate">Play Next</span>
          </button>

          {/* Divider */}
          <div className="h-px bg-white/10 my-1" />

          {/* Action 3: Save to Liked */}
          <button
            type="button"
            role="menuitem"
            onClick={handleLikeAction}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-white/90 hover:text-white hover:bg-white/10 transition-colors cursor-pointer group text-left"
          >
            <Heart
              className={`w-4 h-4 shrink-0 transition-colors ${
                liked ? 'text-emerald-400 fill-emerald-400' : 'text-vasufy-subdued group-hover:text-white'
              }`}
            />
            <span className="flex-1 truncate">
              {liked ? 'Remove from Liked' : 'Save to Liked'}
            </span>
            {liked && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
          </button>
        </div>
      )}
    </div>
  );
};
