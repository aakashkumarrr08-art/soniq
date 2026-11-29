import React, { useState } from "react";
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Shuffle, 
  Repeat, 
  Repeat1, 
  Volume2, 
  Volume1, 
  VolumeX, 
  ChevronDown, 
  Heart,
  ListMusic
} from "lucide-react";
import { usePlayer } from "../../context/PlayerContext";
import { YouTubePlayer } from "./YouTubePlayer";
import { PlaybackSourceSelector } from "./PlaybackSourceSelector";
import { getTrackCover, handleCoverError } from "../../utils/mediaMetadata";

export const MobilePlayerModal = ({ isOpen, onClose }) => {
  const {
    currentTrack,
    playbackMode,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    isShuffled,
    repeatMode,
    queue,
    queueIndex,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    nextTrack,
    prevTrack,
    toggleShuffle,
    cycleRepeat,
    toggleLike,
    isLiked,
    toggleQueue
  } = usePlayer();

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const upcomingCount = queue ? Math.max(0, queue.length - 1 - queueIndex) : 0;

  if (!isOpen || !currentTrack) return null;

  const isYouTube = playbackMode === "youtube";

  const formatTime = (secs, isTotalDuration = false) => {
    if (isNaN(secs) || secs < 0) return isTotalDuration ? "--:--" : "0:00";
    if (isTotalDuration && secs === 0) return "--:--";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const displayTime = isScrubbing ? scrubValue : currentTime;
  const progressPercent = duration ? (displayTime / duration) * 100 : 0;
  const volumePercent = isMuted ? 0 : volume * 100;

  const handleScrubChange = (e) => {
    setScrubValue(Number(e.target.value));
  };

  const handleScrubStart = () => {
    setIsScrubbing(true);
    setScrubValue(currentTime);
  };

  const handleScrubEnd = () => {
    setIsScrubbing(false);
    seek(scrubValue);
  };

  const trackId = currentTrack.id || currentTrack._id;

  return (
    <div className="md:hidden fixed inset-0 z-[70] bg-vasufy-surface/98 backdrop-blur-2xl flex flex-col justify-between p-5 sm:p-6 pb-8 select-none animate-in slide-in-from-bottom duration-300 overflow-y-auto">
      {/* Top Bar with Dismiss Chevron */}
      <div className="flex items-center justify-between">
        <button
          onClick={onClose}
          title="Collapse Player"
          className="w-11 h-11 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover active:scale-95 transition-all"
        >
          <ChevronDown className="w-7 h-7" />
        </button>

        <div className="text-center min-w-0 flex-1 px-2 flex flex-col items-center">
          <PlaybackSourceSelector compact={false} />
          <p className="text-xs font-semibold text-white truncate mt-1">
            {isYouTube
              ? (currentTrack.youtubeChannel || currentTrack.officialLabel || currentTrack.albumTitle || "Licensed Distribution")
              : (currentTrack.albumTitle || currentTrack.genre || "Single")}
          </p>
        </div>

        <button
          onClick={() => {
            onClose();
            toggleQueue();
          }}
          title={upcomingCount > 0 ? `Queue (${upcomingCount} up next)` : "Queue"}
          className="w-11 h-11 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover active:scale-95 transition-all relative"
        >
          <ListMusic className="w-5 h-5" />
          {upcomingCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-vasufy-primary text-black text-[9px] font-bold flex items-center justify-center leading-none">
              {upcomingCount > 99 ? '99+' : upcomingCount}
            </span>
          )}
        </button>
      </div>

      {/* Middle Centerpiece: Official 16:9 Video Player (YouTube) OR Album Artwork (Native) */}
      <div className="my-auto py-3 flex justify-center w-full">
        {isYouTube ? (
          <div className="w-full flex justify-center">
            <YouTubePlayer isEmbeddedModal={true} />
          </div>
        ) : (
          <div className="relative aspect-square w-full max-w-[270px] xs:max-w-[320px] rounded-2xl overflow-hidden shadow-2xl border border-white/10">
            <img
              src={getTrackCover(currentTrack)}
              onError={handleCoverError}
              alt={currentTrack.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}
      </div>

      {/* Bottom Control Section */}
      <div className="space-y-4 max-w-[340px] mx-auto w-full">
        {/* Track Title + Artist + Like Button */}
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-xl font-black text-white truncate tracking-tight">
              {currentTrack.title}
            </h2>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-sm text-vasufy-subdued truncate">
                {currentTrack.artist}
              </p>
              {isYouTube ? (
                <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-red-950/70 text-red-400 border border-red-500/30 uppercase font-bold">
                  YouTube
                </span>
              ) : (
                <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/70 text-emerald-400 border border-emerald-500/30 font-mono">
                  {currentTrack.licenceName?.includes("CC") ? currentTrack.licenceName.match(/CC[^)]+/)?.[0] || "CC" : "Native"}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={() => toggleLike(trackId)}
            title={isLiked(trackId) ? "Remove from Liked" : "Save to Liked"}
            className="w-11 h-11 rounded-full flex items-center justify-center active:scale-90 transition-transform shrink-0"
          >
            <Heart
              className={`w-6 h-6 transition-colors ${
                isLiked(trackId)
                  ? "text-emerald-400 fill-emerald-400"
                  : "text-vasufy-subdued"
              }`}
            />
          </button>
        </div>

        {/* Timeline Scrubber Slider */}
        <div className="space-y-1.5">
          <div className="relative flex items-center py-1">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={displayTime}
              onMouseDown={handleScrubStart}
              onTouchStart={handleScrubStart}
              onChange={handleScrubChange}
              onMouseUp={handleScrubEnd}
              onTouchEnd={handleScrubEnd}
              className="w-full h-1.5 bg-vasufy-cardHover rounded-full"
              style={{
                background: isYouTube
                  ? `linear-gradient(to right, #ef4444 ${progressPercent}%, #2e2e3d ${progressPercent}%)`
                  : `linear-gradient(to right, #10b981 ${progressPercent}%, #2e2e3d ${progressPercent}%)`
              }}
            />
          </div>
          <div className="flex justify-between text-xs font-mono text-vasufy-muted">
            <span>{formatTime(displayTime, false)}</span>
            <span>{formatTime(duration, true)}</span>
          </div>
        </div>

        {/* Primary Controls Deck */}
        <div className="flex items-center justify-between px-1">
          <button
            onClick={toggleShuffle}
            title={isShuffled ? "Shuffle Enabled" : "Shuffle Disabled"}
            className={`w-11 h-11 rounded-full flex items-center justify-center active:scale-95 transition-colors relative ${
              isShuffled ? "text-vasufy-primary" : "text-vasufy-subdued"
            }`}
          >
            <Shuffle className="w-5 h-5" />
            {isShuffled && (
              <span className="w-1 h-1 rounded-full bg-vasufy-primary absolute bottom-1.5 left-1/2 -translate-x-1/2"></span>
            )}
          </button>

          <button
            onClick={prevTrack}
            title="Previous Track"
            className="w-12 h-12 rounded-full flex items-center justify-center text-white active:scale-95 transition-transform"
          >
            <SkipBack className="w-7 h-7 fill-current" />
          </button>

          <button
            onClick={togglePlay}
            title={isPlaying ? "Pause" : "Play"}
            className={`w-16 h-16 rounded-full flex items-center justify-center shadow-play-btn active:scale-90 transition-transform ${
              isYouTube
                ? "bg-gradient-to-tr from-red-600 to-rose-500 text-white"
                : "bg-gradient-to-tr from-emerald-500 to-teal-400 text-black"
            }`}
          >
            {isPlaying ? (
              <Pause className={`w-7 h-7 ${isYouTube ? "fill-white text-white" : "fill-black text-black"}`} />
            ) : (
              <Play className={`w-7 h-7 ml-1 ${isYouTube ? "fill-white text-white" : "fill-black text-black"}`} />
            )}
          </button>

          <button
            onClick={nextTrack}
            title="Next Track"
            className="w-12 h-12 rounded-full flex items-center justify-center text-white active:scale-95 transition-transform"
          >
            <SkipForward className="w-7 h-7 fill-current" />
          </button>

          <button
            onClick={cycleRepeat}
            title={`Repeat: ${repeatMode}`}
            className={`w-11 h-11 rounded-full flex items-center justify-center active:scale-95 transition-colors relative ${
              repeatMode !== "off" ? "text-vasufy-primary" : "text-vasufy-subdued"
            }`}
          >
            {repeatMode === "one" ? (
              <Repeat1 className="w-5 h-5" />
            ) : (
              <Repeat className="w-5 h-5" />
            )}
            {repeatMode !== "off" && (
              <span className="w-1 h-1 rounded-full bg-vasufy-primary absolute bottom-1.5 left-1/2 -translate-x-1/2"></span>
            )}
          </button>
        </div>

        {/* Volume Slider Row */}
        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={toggleMute}
            title={isMuted ? "Unmute" : "Mute"}
            className="w-10 h-10 rounded-full flex items-center justify-center text-vasufy-subdued active:scale-95 transition-colors"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : volume < 0.5 ? (
              <Volume1 className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <div className="relative flex-1 flex items-center py-1">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full h-1 bg-vasufy-cardHover rounded-full"
              style={{
                background: `linear-gradient(to right, #10b981 ${volumePercent}%, #2e2e3d ${volumePercent}%)`
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
