import React, { useState } from 'react';
import { X, Play, Trash2, Music2, ChevronDown, History } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { getTrackCover, handleCoverError, resolveTrackDuration } from '../../utils/mediaMetadata';

export const QueueDrawer = () => {
  const {
    currentTrack,
    duration,
    queue,
    queueIndex,
    isQueueOpen,
    closeQueue,
    playQueueIndex,
    removeFromQueue,
    clearUpcomingQueue
  } = usePlayer();

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  if (!isQueueOpen) return null;

  // Separate currently playing from upcoming tracks and played history
  const upcomingTracks = queue.slice(queueIndex + 1);
  const upcomingCount = upcomingTracks.length;
  const historyTracks = queue.slice(0, queueIndex);

  return (
    <>
      {/* Semi-transparent Backdrop for outside clicks */}
      <div
        onClick={closeQueue}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[60] animate-in fade-in duration-200"
      />

      {/* Slide-over Queue Drawer */}
      <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-vasufy-surface/98 backdrop-blur-2xl border-l border-vasufy-border/80 shadow-2xl z-[65] flex flex-col pb-32 md:pb-24 animate-in slide-in-from-right duration-200 select-none">
        {/* Header */}
        <div className="p-5 border-b border-vasufy-border/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Music2 className="w-5 h-5 text-vasufy-primary" />
            <h2 className="text-base font-bold text-white tracking-tight">Playback Queue</h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-vasufy-cardHover text-vasufy-primary font-mono font-medium">
              {upcomingCount} up next
            </span>
          </div>
          <div className="flex items-center gap-2">
            {upcomingCount > 0 && typeof clearUpcomingQueue === 'function' && (
              <button
                onClick={clearUpcomingQueue}
                title="Clear Upcoming Queue"
                className="text-[11px] font-semibold text-vasufy-subdued hover:text-rose-400 px-2 py-1 rounded-md hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
              >
                Clear
              </button>
            )}
            <button
              onClick={closeQueue}
              title="Close Queue"
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white active:scale-95 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Queue Content Scrollable */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Section: Now Playing */}
          {currentTrack && (
            <div>
              <h3 className="text-xs font-bold text-vasufy-subdued uppercase tracking-wider mb-2.5">
                Now Playing
              </h3>
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-vasufy-card border border-vasufy-border/80 shadow-sm">
                <img
                  src={getTrackCover(currentTrack)}
                  onError={handleCoverError}
                  alt={currentTrack.title}
                  className="w-12 h-12 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-vasufy-primary truncate">
                    {currentTrack.title}
                  </p>
                  <p className="text-xs text-vasufy-subdued truncate">
                    {currentTrack.artist}
                  </p>
                </div>
                <span className="text-xs font-mono text-vasufy-subdued pr-1">
                  {resolveTrackDuration(currentTrack, duration, true)}
                </span>
              </div>
            </div>
          )}

          {/* Section: Next Up */}
          <div>
            <h3 className="text-xs font-bold text-vasufy-subdued uppercase tracking-wider mb-2.5 flex items-center justify-between">
              <span>Next In Queue ({upcomingCount})</span>
              <span className="text-[11px] text-vasufy-muted normal-case font-normal">
                Click to jump
              </span>
            </h3>

            <div className="space-y-1">
              {upcomingTracks.map((track, relIdx) => {
                const actualIdx = queueIndex + 1 + relIdx;
                return (
                  <div
                    key={`${track.id || track._id}-${actualIdx}`}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-vasufy-cardHover/70 transition-all group cursor-pointer"
                    onClick={() => playQueueIndex(actualIdx)}
                  >
                    <span className="w-4 text-xs font-mono text-vasufy-muted group-hover:text-white">
                      {relIdx + 1}
                    </span>
                    <img
                      src={getTrackCover(track)}
                      onError={handleCoverError}
                      alt={track.title}
                      className="w-10 h-10 rounded-md object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white truncate group-hover:text-vasufy-primary transition-colors">
                        {track.title}
                      </p>
                      <p className="text-[11px] text-vasufy-subdued truncate">
                        {track.artist}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFromQueue(actualIdx);
                      }}
                      title="Remove from queue"
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded hover:text-rose-400 text-vasufy-subdued transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-mono text-vasufy-muted">
                      {resolveTrackDuration(track)}
                    </span>
                  </div>
                );
              })}

              {upcomingCount === 0 && (
                <p className="text-xs text-vasufy-muted italic text-center py-6">
                  No upcoming tracks in queue. Select any song or use &quot;Add to Queue&quot; to enqueue music!
                </p>
              )}
            </div>
          </div>

          {/* Section: Previously Played (Expandable) */}
          {historyTracks.length > 0 && (
            <div className="pt-2 border-t border-vasufy-border/40">
              <button
                onClick={() => setIsHistoryOpen(prev => !prev)}
                className="w-full flex items-center justify-between text-xs font-bold text-vasufy-subdued uppercase tracking-wider py-1.5 hover:text-white transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-vasufy-muted" />
                  <span>Previously Played ({historyTracks.length})</span>
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isHistoryOpen ? 'rotate-180' : ''}`} />
              </button>

              {isHistoryOpen && (
                <div className="space-y-1 mt-2">
                  {historyTracks.map((track, histIdx) => (
                    <div
                      key={`hist-${track.id || track._id}-${histIdx}`}
                      onClick={() => playQueueIndex(histIdx)}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-vasufy-cardHover/50 transition-all cursor-pointer group opacity-75 hover:opacity-100"
                    >
                      <span className="w-4 text-xs font-mono text-vasufy-muted">
                        {histIdx + 1}
                      </span>
                      <img
                        src={getTrackCover(track)}
                        onError={handleCoverError}
                        alt={track.title}
                        className="w-8 h-8 rounded object-cover shrink-0 grayscale group-hover:grayscale-0 transition-all"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-vasufy-subdued truncate group-hover:text-white">
                          {track.title}
                        </p>
                        <p className="text-[10px] text-vasufy-muted truncate">
                          {track.artist}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-vasufy-muted">
                        {resolveTrackDuration(track)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
