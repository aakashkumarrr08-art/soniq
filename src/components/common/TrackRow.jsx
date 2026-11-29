import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, Heart, ListPlus, ListVideo } from 'lucide-react';
import { YouTubeIcon } from './YouTubeIcon';
import { TrackActionMenu } from './TrackActionMenu';
import { usePlayer } from '../../context/PlayerContext';
import { getTrackCover, handleCoverError, resolveTrackDuration } from '../../utils/mediaMetadata';

export const TrackRow = ({ track, index, playlistContext = null }) => {
  const navigate = useNavigate();
  const {
    currentTrack,
    isPlaying,
    duration,
    playTrack,
    togglePlay,
    toggleLike,
    isLiked,
    isTrackPlayable,
    setPlaybackAlert,
    addToQueue,
    playNext
  } = usePlayer();

  const isPlayable = isTrackPlayable ? isTrackPlayable(track) : (track.isPlayable !== false && track.embeddable !== false && track.verificationStatus !== "restricted");

  const trackId = track.id || track._id;
  const currentId = currentTrack?.id || currentTrack?._id;
  const isCurrent = currentId === trackId;
  const isPlayingNow = isCurrent && isPlaying;

  const handleRowClick = () => {
    if (!isPlayable) {
      const msg = track.playbackBlockedMessage || (track.verificationStatus === "pending"
        ? "Track unavailable: Pending manual licensing review."
        : "Track unavailable: External playback is restricted for this track.");
      if (typeof setPlaybackAlert === "function") {
        setPlaybackAlert({ visible: true, message: msg, type: "warning" });
        setTimeout(() => setPlaybackAlert(prev => ({ ...prev, visible: false })), 4000);
      }
      return;
    }
    if (isCurrent) {
      togglePlay();
    } else {
      playTrack(track, playlistContext);
    }
  };

  return (
    <div
      onClick={handleRowClick}
      className={`group grid grid-cols-[28px_1fr_auto] sm:grid-cols-[40px_1fr_1fr_auto] items-center px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all duration-150 cursor-pointer select-none active:bg-vasufy-cardHover ${!isPlayable ? "opacity-65 hover:opacity-90 " : ""}${
        isCurrent
          ? 'bg-vasufy-cardHover/90 text-vasufy-primary'
          : 'hover:bg-vasufy-cardHover/60 text-vasufy-subdued hover:text-white'
      }`}
    >
      {/* Col 1: Index / Play Icon / Equalizer */}
      <div className="flex items-center justify-start text-xs font-mono font-medium">
        {isPlayingNow ? (
          <div className="flex items-end gap-0.5 h-3.5 pr-2">
            <span className="w-1 bg-emerald-400 rounded-full playing-bar-1"></span>
            <span className="w-1 bg-emerald-400 rounded-full playing-bar-2"></span>
            <span className="w-1 bg-emerald-400 rounded-full playing-bar-3"></span>
          </div>
        ) : (
          <>
            <span className="sm:group-hover:hidden text-vasufy-muted w-4">
              {index !== undefined ? index + 1 : '•'}
            </span>
            {isPlayable ? (
              <Play className="w-3.5 h-3.5 fill-current text-white hidden sm:group-hover:block" />
            ) : (
              <span title="Unavailable for playback" className="text-zinc-500 font-mono text-[11px] hidden sm:group-hover:block">✕</span>
            )}
          </>
        )}
      </div>

      {/* Col 2: Thumbnail + Title + Artist */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2 sm:pr-4">
        <img
          src={getTrackCover(track)}
          onError={handleCoverError}
          alt={track.title}
          className="w-10 h-10 rounded-md object-cover shrink-0 shadow-sm"
        />
        <div className="min-w-0 flex-1">
          <p className={`text-xs sm:text-sm font-semibold truncate ${
            isCurrent ? 'text-vasufy-primary font-bold' : 'text-white'
          }`}>
            {track.title}
          </p>
          <div className="flex items-center gap-1.5">
            <p 
              onClick={(e) => {
                e.stopPropagation();
                const targetArtist = track.artistId || `artist-${encodeURIComponent(track.artist)}`;
                navigate(`/artist/${targetArtist}`);
              }}
              className="text-[11px] sm:text-xs text-vasufy-subdued hover:text-white hover:underline truncate mt-0.5 transition-colors"
            >
              {track.artist}
            </p>
            {!isPlayable ? (
              <span className="hidden md:inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded bg-zinc-900/90 text-rose-400 font-semibold ml-1 border border-rose-500/30 truncate max-w-[120px]">
                Restricted
              </span>
            ) : null}
            {track.provider === 'audius' || track.source === 'audius' ? (
              <span className="hidden md:inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded bg-purple-950/70 text-purple-300 font-semibold ml-1 border border-purple-500/30 truncate max-w-[120px]">
                Audius
              </span>
            ) : track.provider === 'jamendo' || track.source === 'jamendo' ? (
              <span className="hidden md:inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-300 font-semibold ml-1 border border-amber-500/30 truncate max-w-[120px]">
                Jamendo
              </span>
            ) : track.provider === 'archive_org' || track.source === 'archive_org' ? (
              <span className="hidden md:inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded bg-blue-950/70 text-blue-300 font-semibold ml-1 border border-blue-500/30 truncate max-w-[120px]">
                Archive.org
              </span>
            ) : track.permittedStreamingMethod === 'official_youtube_embed' || track.youtubeVideoId ? (
              <span className="hidden md:inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded bg-red-950/70 text-red-400 font-semibold ml-1 border border-red-500/20 truncate max-w-[120px]">
                <YouTubeIcon className="w-2.5 h-2.5 fill-current" />
                YouTube
              </span>
            ) : track.licenceName ? (
              <span className="hidden md:inline-block text-[9px] px-1.5 py-0.2 rounded bg-vasufy-input/80 text-vasufy-muted font-mono ml-1 border border-white/5 truncate max-w-[120px]">
                {track.licenceName.includes('CC') ? track.licenceName.match(/CC[^)]+/)?.[0] || 'CC' : 'Licensed'}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Col 3: Album (Hidden on Mobile) */}
      <div className="hidden sm:block min-w-0 pr-4">
        <p
          onClick={(e) => {
            e.stopPropagation();
            const targetAlbum = track.albumId || `album-${encodeURIComponent(track.albumTitle || track.album || 'Single')}`;
            navigate(`/album/${targetAlbum}`);
          }}
          className="text-xs text-vasufy-subdued hover:text-white hover:underline truncate transition-colors"
        >
          {track.albumTitle || track.album || 'Single'}
        </p>
      </div>

      {/* Col 4: Queue Actions + Like + Duration + Unified Action Menu */}
      <div className="flex items-center justify-end gap-1 sm:gap-1.5 text-xs font-mono">
        {/* Play Next Button (Desktop hover quick-action) */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            playNext(track);
          }}
          title="Play Next"
          aria-label="Play Next"
          className="w-8 h-8 rounded-full hidden md:flex items-center justify-center hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-vasufy-primary opacity-40 sm:group-hover:opacity-100 transition-all active:scale-90"
        >
          <ListVideo className="w-3.5 h-3.5" />
        </button>

        {/* Add to Queue Button (Desktop hover quick-action) */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            addToQueue(track);
          }}
          title="Add to Queue"
          aria-label="Add to Queue"
          className="w-8 h-8 rounded-full hidden md:flex items-center justify-center hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-vasufy-primary opacity-40 sm:group-hover:opacity-100 transition-all active:scale-90"
        >
          <ListPlus className="w-3.5 h-3.5" />
        </button>

        {/* Like Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleLike(trackId);
          }}
          title={isLiked(trackId) ? "Remove from Liked" : "Save to Liked"}
          aria-label={isLiked(trackId) ? "Remove from Liked" : "Save to Liked"}
          className="w-8 h-8 sm:w-8 sm:h-8 rounded-full hidden sm:flex items-center justify-center hover:text-white active:scale-90 transition-transform"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isLiked(trackId)
                ? 'text-emerald-400 fill-emerald-400 scale-110 opacity-100'
                : 'text-vasufy-subdued hover:text-white opacity-40 sm:group-hover:opacity-100'
            }`}
          />
        </button>

        {/* Duration */}
        <span className="text-vasufy-subdued w-9 sm:w-10 text-right text-[11px] sm:text-xs shrink-0 pr-0.5">
          {resolveTrackDuration(track, duration, isCurrent)}
        </span>

        {/* Unified Accessible Action Menu (Always accessible across mobile, tablet, and desktop) */}
        <TrackActionMenu track={track} size="sm" align="right" />
      </div>
    </div>
  );
};
