import React, { useState } from 'react';
import { Play, Pause, Heart, Share2, Check } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { sanitizeImageUrl, handleCoverError, SAFE_FALLBACK_COVER } from '../../utils/mediaMetadata';

export const HeroHeader = ({
  type = 'PLAYLIST',
  title,
  subtitle,
  description,
  coverImage,
  creatorName,
  creatorImage,
  stats,
  gradientColor = 'from-emerald-900 to-vasufy-bg',
  tracks = [],
  isArtist = false,
  onFollow,
  isFollowing = false,
  primaryRole
}) => {
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();
  const [isSaved, setIsSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const currentId = currentTrack?.id || currentTrack?._id;
  const isCurrentPlayingContext = tracks.some(t => (t.id || t._id) === currentId) && isPlaying;

  const handlePrimaryPlay = () => {
    if (isCurrentPlayingContext) {
      togglePlay();
    } else if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`relative bg-gradient-to-b ${gradientColor} px-4 sm:px-6 pt-10 sm:pt-14 pb-8 sm:pb-10 flex flex-col justify-end select-none`}>
      {/* Top Banner Content */}
      <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 sm:gap-8 z-10">
        <img
          src={sanitizeImageUrl(coverImage, SAFE_FALLBACK_COVER)}
          onError={handleCoverError}
          alt={title}
          className={`w-36 h-36 sm:w-52 sm:h-52 md:w-56 md:h-56 object-cover object-top shadow-2xl shrink-0 border border-white/10 ${
            isArtist ? 'rounded-full aspect-square ring-4 ring-black/40' : 'rounded-2xl'
          }`}
        />

        <div className="flex flex-col text-center sm:text-left min-w-0 flex-1">
          <div className="flex items-center justify-center sm:justify-start gap-2 mb-1.5 sm:mb-2">
            <span className="text-[11px] sm:text-xs uppercase font-bold tracking-widest text-emerald-400">
              {type}
            </span>
            {primaryRole && (
              <span className="text-[10px] sm:text-[11px] font-semibold text-vasufy-subdued bg-white/10 px-2 py-0.5 rounded-full border border-white/10">
                {primaryRole}
              </span>
            )}
          </div>
          <h1 className="font-display font-black text-2xl sm:text-4xl md:text-5xl lg:text-6xl text-white tracking-tight line-clamp-2 mb-2 sm:mb-3">
            {title}
          </h1>
          {description && (
            <p className="text-xs sm:text-sm text-vasufy-subdued max-w-2xl mb-3 sm:mb-4 line-clamp-2">
              {description}
            </p>
          )}

          {/* Stats & Creator Line */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-vasufy-text font-medium">
            {creatorImage && (
              <img
                src={creatorImage}
                alt={creatorName}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover mr-1"
              />
            )}
            {creatorName && <span className="font-bold text-white">{creatorName}</span>}
            {stats && <span className="text-vasufy-subdued">• {stats}</span>}
          </div>
        </div>
      </div>

      {/* Action Control Strip */}
      <div className="flex items-center gap-3 sm:gap-4 mt-6 sm:mt-8 z-10 flex-wrap">
        <button
          onClick={handlePrimaryPlay}
          title={isCurrentPlayingContext ? "Pause" : "Play"}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black flex items-center justify-center shadow-play-btn hover:scale-105 active:scale-95 transition-all"
        >
          {isCurrentPlayingContext ? (
            <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-black text-black" />
          ) : (
            <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-black text-black ml-0.5 sm:ml-1" />
          )}
        </button>

        {isArtist && onFollow && (
          <button
            onClick={onFollow}
            className={`px-5 sm:px-6 py-2 sm:py-2.5 rounded-full font-bold text-xs uppercase tracking-wider transition-all duration-200 border ${
              isFollowing
                ? 'border-white/50 text-white bg-white/10 hover:border-red-500/70 hover:text-red-400 hover:bg-red-500/10'
                : 'border-white/80 text-white hover:border-[#1ed760] hover:text-[#1ed760] hover:scale-105 active:scale-95 bg-black/40'
            }`}
          >
            {isFollowing ? 'Following' : 'Follow'}
          </button>
        )}

        <button
          onClick={() => setIsSaved(prev => !prev)}
          title={isSaved ? "Saved to Library" : "Save to Library"}
          className={`p-2.5 sm:p-3 rounded-full bg-vasufy-card/60 hover:bg-vasufy-cardHover border border-vasufy-border/60 transition-all hover:scale-105 active:scale-95 ${
            isSaved ? 'text-emerald-400 border-emerald-500/50' : 'text-vasufy-subdued hover:text-white'
          }`}
        >
          <Heart className={`w-5 h-5 ${isSaved ? 'fill-emerald-400' : ''}`} />
        </button>

        <button
          onClick={handleShare}
          title="Share link"
          className="p-2.5 sm:p-3 rounded-full bg-vasufy-card/60 hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white border border-vasufy-border/60 transition-all hover:scale-105 active:scale-95 relative"
        >
          {copied ? (
            <Check className="w-5 h-5 text-emerald-400 animate-in zoom-in" />
          ) : (
            <Share2 className="w-5 h-5" />
          )}
        </button>
        {copied && (
          <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-md border border-emerald-500/40 animate-in fade-in">
            Link copied!
          </span>
        )}
      </div>

      {/* Bottom Gradient Fade */}
      <div className="absolute inset-0 bg-gradient-to-t from-vasufy-bg via-transparent to-transparent pointer-events-none"></div>
    </div>
  );
};
