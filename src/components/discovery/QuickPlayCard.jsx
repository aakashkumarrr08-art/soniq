import React from 'react';
import { Play, Pause, ListPlus, ListVideo } from 'lucide-react';
import { TrackActionMenu } from '../common/TrackActionMenu';
import { usePlayer } from '../../context/PlayerContext';
import { getTrackCover, handleCoverError } from '../../utils/mediaMetadata';

export const QuickPlayCard = ({ track, queue = [] }) => {
  const { currentTrack, isPlaying, playTrack, togglePlay, addToQueue, playNext } = usePlayer();

  if (!track) return null;

  const trackId = track.id || track._id;
  const currentId = currentTrack?.id || currentTrack?._id;
  const isCurrentPlaying = currentId === trackId && isPlaying;

  const handleCardClick = () => {
    if (currentId === trackId) {
      togglePlay();
    } else {
      playTrack(track, queue.length > 0 ? queue : [track]);
    }
  };

  const handlePlayButtonClick = (e) => {
    e.stopPropagation();
    if (currentId === trackId) {
      togglePlay();
    } else {
      playTrack(track, queue.length > 0 ? queue : [track]);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className="group relative flex items-center bg-white/5 hover:bg-white/10 rounded-lg overflow-hidden transition-all duration-300 cursor-pointer select-none border border-white/5 hover:border-white/15 pr-3 shadow-sm hover:shadow-md"
    >
      {/* Square Cover Image on Left */}
      <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 bg-vasufy-input overflow-hidden">
        <img
          src={getTrackCover(track)}
          onError={handleCoverError}
          alt={track.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
      </div>

      {/* Track Info in Middle */}
      <div className="flex-1 min-w-0 px-3 sm:px-4">
        <h4
          className={`font-bold text-xs sm:text-sm truncate transition-colors ${
            currentId === trackId ? 'text-[#1ed760]' : 'text-white'
          }`}
          title={track.title}
        >
          {track.title}
        </h4>
        <p className="text-[11px] sm:text-xs text-vasufy-subdued truncate mt-0.5" title={track.artist}>
          {track.artist}
        </p>
      </div>

      {/* Action Buttons on Right */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            playNext(track);
          }}
          title="Play Next"
          aria-label="Play Next"
          className="w-8 h-8 rounded-full bg-black/60 hover:bg-black text-white hidden md:flex items-center justify-center opacity-40 sm:group-hover:opacity-100 transition-all hover:scale-105 active:scale-95"
        >
          <ListVideo className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            addToQueue(track);
          }}
          title="Add to Queue"
          aria-label="Add to Queue"
          className="w-8 h-8 rounded-full bg-black/60 hover:bg-black text-white hidden md:flex items-center justify-center opacity-40 sm:group-hover:opacity-100 transition-all hover:scale-105 active:scale-95"
        >
          <ListPlus className="w-3.5 h-3.5" />
        </button>

        {/* Unified Accessible Action Menu (Visible and touch-accessible on mobile and desktop) */}
        <TrackActionMenu track={track} size="sm" align="right" />

        {/* Floating Green Play Button */}
        <button
          onClick={handlePlayButtonClick}
          title={isCurrentPlaying ? "Pause" : "Play"}
          aria-label={isCurrentPlaying ? "Pause" : "Play"}
          className={`shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-black flex items-center justify-center shadow-lg transition-all duration-300 ${
            isCurrentPlaying
              ? 'opacity-100 scale-100'
              : 'opacity-100 sm:opacity-0 translate-x-0 sm:translate-x-1 sm:group-hover:opacity-100 sm:group-hover:translate-x-0 hover:scale-105 active:scale-95'
          }`}
        >
          {isCurrentPlaying ? (
            <Pause className="w-4 h-4 fill-black text-black" />
          ) : (
            <Play className="w-4 h-4 fill-black text-black ml-0.5" />
          )}
        </button>
      </div>
    </div>
  );
};
