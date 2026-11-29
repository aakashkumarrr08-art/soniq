import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause } from 'lucide-react';
import { TrackActionMenu } from './TrackActionMenu';
import { usePlayer } from '../../context/PlayerContext';
import { getTrackCover, handleCoverError } from '../../utils/mediaMetadata';

export const MusicCard = ({ item, type = 'playlist' }) => {
  const navigate = useNavigate();
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();

  const itemId = item.id || item._id;
  const currentId = currentTrack?.id || currentTrack?._id;

  const isCurrentPlaying = (
    (type === 'track' && currentId === itemId) ||
    (type !== 'track' && item.tracks?.some(t => (t.id || t._id) === currentId))
  ) && isPlaying;

  const handleCardClick = () => {
    if (type === 'album') {
      navigate(`/album/${itemId}`);
    } else if (type === 'playlist') {
      navigate(`/playlist/${itemId}`);
    } else if (type === 'artist') {
      navigate(`/artist/${itemId}`);
    } else if (type === 'track') {
      playTrack(item);
    }
  };

  const handlePlayButtonClick = (e) => {
    e.stopPropagation();
    if (type === 'track') {
      if (currentId === itemId) {
        togglePlay();
      } else {
        playTrack(item);
      }
    } else if (item.tracks && item.tracks.length > 0) {
      if (isCurrentPlaying) {
        togglePlay();
      } else {
        playTrack(item.tracks[0], item.tracks);
      }
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className="p-3 sm:p-3.5 rounded-2xl bg-vasufy-card/60 hover:bg-vasufy-cardHover border border-vasufy-border/40 hover:border-vasufy-border transition-all duration-300 group cursor-pointer flex flex-col relative shadow-sm hover:shadow-card-hover select-none"
    >
      {/* Cover Image Container */}
      <div className="relative aspect-square w-full rounded-xl overflow-hidden mb-3 bg-vasufy-input shadow-md">
        <img
          src={getTrackCover(item)}
          onError={handleCoverError}
          alt={item.title || item.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Action Menu for Track items */}
        {type === 'track' && (
          <div className="absolute top-2.5 right-2.5 z-20">
            <TrackActionMenu
              track={item}
              size="sm"
              align="right"
              buttonClassName="bg-black/60 hover:bg-black text-white/90 backdrop-blur-md border border-white/10 shadow-md"
            />
          </div>
        )}

        {/* Floating Circular Play Action Button */}
        <button
          onClick={handlePlayButtonClick}
          title={isCurrentPlaying ? "Pause" : "Play"}
          className={`absolute bottom-2.5 right-2.5 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black flex items-center justify-center shadow-play-btn transition-all duration-300 ${
            isCurrentPlaying
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-100 sm:opacity-0 translate-y-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 hover:scale-105 active:scale-95'
          }`}
        >
          {isCurrentPlaying ? (
            <Pause className="w-5 h-5 fill-black text-black" />
          ) : (
            <Play className="w-5 h-5 fill-black text-black ml-0.5" />
          )}
        </button>
      </div>

      {/* Content Text */}
      <div className="min-w-0">
        <h4 className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-vasufy-primary transition-colors">
          {item.title || item.name}
        </h4>
        <div className="flex items-center gap-1.5 justify-between mt-0.5 sm:mt-1">
          <p className="text-[11px] sm:text-xs text-vasufy-subdued truncate">
            {item.artist || item.description || item.owner || (item.genre ? item.genre : 'Music')}
          </p>
          {item.permittedStreamingMethod === 'official_youtube_embed' || item.youtubeVideoId ? (
            <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-red-950/80 text-red-400 border border-red-500/30 font-bold uppercase tracking-wider">
              YT
            </span>
          ) : item.licenceName ? (
            <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-500/20 font-mono">
              CC
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
};
