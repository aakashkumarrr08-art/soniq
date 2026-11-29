import React from 'react';
import { Play, Pause, Video, ListPlus, ListVideo } from 'lucide-react';
import { TrackActionMenu } from '../common/TrackActionMenu';
import { usePlayer } from '../../context/PlayerContext';
import { getTrackCover, handleCoverError, resolveTrackDuration } from '../../utils/mediaMetadata';

export const DiscoveryTrackCard = ({ track, queue = [] }) => {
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

  // Determine Source Badge
  const isYT = track.permittedStreamingMethod === 'official_youtube_embed' || Boolean(track.youtubeVideoId);
  const isAudius = track.provider === 'audius' || track.source === 'audius';
  const isJamendo = track.provider === 'jamendo';

  return (
    <div
      onClick={handleCardClick}
      className="group relative flex flex-col p-3 rounded-2xl bg-vasufy-card/50 hover:bg-vasufy-cardHover border border-white/5 hover:border-white/15 transition-all duration-300 cursor-pointer select-none shadow-sm hover:shadow-card-hover w-[160px] sm:w-[180px] md:w-[195px] flex-shrink-0"
    >
      {/* Artwork Container */}
      <div className="relative aspect-square w-full rounded-xl overflow-hidden mb-3 bg-vasufy-input shadow-md">
        <img
          src={getTrackCover(track)}
          onError={handleCoverError}
          alt={track.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Source Badge on Top-Right */}
        <div className="absolute top-2 right-2 flex items-center gap-1">
          {isYT && (
            <span className="flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-red-400 border border-red-500/40 font-bold uppercase tracking-wider shadow">
              <Video className="w-2.5 h-2.5" />
              YT
            </span>
          )}
          {isAudius && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-purple-400 border border-purple-500/40 font-bold uppercase tracking-wider shadow">
              Audius
            </span>
          )}
          {isJamendo && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-emerald-400 border border-emerald-500/40 font-bold uppercase tracking-wider shadow">
              CC
            </span>
          )}
        </div>

        {/* Floating Queue Actions (Hover on Desktop, subtly visible on Touch) */}
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-200">
          <button
            onClick={(e) => {
              e.stopPropagation();
              playNext(track);
            }}
            title="Play Next"
            className="w-8 h-8 rounded-full bg-black/80 hover:bg-black text-white flex items-center justify-center backdrop-blur-md border border-white/10 hover:border-white/30 shadow transition-all hover:scale-105 active:scale-95"
          >
            <ListVideo className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              addToQueue(track);
            }}
            title="Add to Queue"
            className="w-8 h-8 rounded-full bg-black/80 hover:bg-black text-white flex items-center justify-center backdrop-blur-md border border-white/10 hover:border-white/30 shadow transition-all hover:scale-105 active:scale-95"
          >
            <ListPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Floating Circular Spotify Green Play Button */}
        <button
          onClick={handlePlayButtonClick}
          title={isCurrentPlaying ? "Pause" : "Play"}
          className={`absolute bottom-2.5 right-2.5 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-black flex items-center justify-center shadow-lg transition-all duration-300 ${
            isCurrentPlaying
              ? 'opacity-100 translate-y-0 scale-100 shadow-emerald-500/30 ring-2 ring-white/20'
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

      {/* Track Details */}
      <div className="min-w-0 flex flex-col flex-1 justify-between">
        <div>
          <h4
            className={`text-sm font-semibold truncate transition-colors ${
              currentId === trackId ? 'text-[#1ed760]' : 'text-white group-hover:text-[#1ed760]'
            }`}
            title={track.title}
          >
            {track.title}
          </h4>
          <p className="text-xs text-vasufy-subdued truncate mt-0.5" title={track.artist}>
            {track.artist || 'Unknown Artist'}
          </p>
        </div>

        <div className="flex items-center justify-between text-[11px] text-vasufy-subdued/80 mt-2 pt-1 border-t border-white/5">
          <span className="truncate max-w-[80px]">
            {track.genre || track.albumTitle || 'Single'}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <span className="font-mono text-[10px]">
              {resolveTrackDuration(track)}
            </span>
            <TrackActionMenu track={track} size="sm" align="right" direction="up" />
          </div>
        </div>
      </div>
    </div>
  );
};
