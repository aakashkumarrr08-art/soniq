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
  ListMusic, 
  Heart,
  ChevronUp,
  Tv
} from "lucide-react";
import { usePlayer } from "../../context/PlayerContext";
import { MobilePlayerModal } from "./MobilePlayerModal";
import { YouTubePlayer } from "./YouTubePlayer";
import { PlaybackSourceSelector } from "./PlaybackSourceSelector";
import { getTrackCover, handleCoverError } from "../../utils/mediaMetadata";

export const PlayerBar = () => {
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
    isQueueOpen,
    isYouTubeDockOpen,
    setIsYouTubeDockOpen,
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
    toggleQueue,
    playbackAlert
  } = usePlayer();

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const [isMobileModalOpen, setIsMobileModalOpen] = useState(false);

  if (!currentTrack) return null;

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
  const upcomingCount = queue ? Math.max(0, queue.length - 1 - queueIndex) : 0;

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

  const isYouTube = playbackMode === "youtube";

  return (
    <>
      <footer className="fixed bottom-14 md:bottom-0 left-0 right-0 h-16 md:h-20 bg-vasufy-surface/98 backdrop-blur-xl border-t border-vasufy-border/80 px-3 md:px-6 flex items-center justify-between z-40 shadow-player select-none">
        {/* Mobile Top Thin Progress Line */}
        <div className="md:hidden absolute top-0 left-0 right-0 h-1 bg-vasufy-border/60">
          <div
            className="h-full bg-vasufy-primary transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Column 1: Now Playing Metadata (Left) */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 w-full md:w-1/4 min-w-0 max-w-[340px]">
          {/* Cover Artwork or YouTube Indicator */}
          <div
            onClick={() => setIsMobileModalOpen(true)}
            className="relative w-11 h-11 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 group cursor-pointer shadow-md bg-vasufy-input"
          >
            <img
              src={getTrackCover(currentTrack)}
              onError={handleCoverError}
              alt={currentTrack.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            {/* Mobile Expand Indicator Overlay */}
            <div className="md:hidden absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <ChevronUp className="w-5 h-5 text-white" />
            </div>
            {/* Playing Animated Equalizer Bar */}
            {isPlaying && (
              <div className="absolute inset-0 bg-black/50 flex items-end justify-center gap-0.5 pb-1">
                <span className="w-1 bg-emerald-400 rounded-full playing-bar-1"></span>
                <span className="w-1 bg-emerald-400 rounded-full playing-bar-2"></span>
                <span className="w-1 bg-emerald-400 rounded-full playing-bar-3"></span>
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p 
              onClick={() => setIsMobileModalOpen(true)}
              className="text-xs sm:text-sm font-bold text-white truncate hover:underline cursor-pointer"
            >
              {currentTrack.title}
            </p>
            <p className="text-[11px] sm:text-xs text-vasufy-subdued truncate hover:text-white cursor-pointer transition-colors">
              {currentTrack.artist}
            </p>

            {/* Clear Playback Engine & Provenance Badge with Source Selector */}
            <div className="flex items-center gap-1.5 mt-0.5">
              <PlaybackSourceSelector compact={true} />

              {isYouTube ? (
                <span className="text-[10px] text-zinc-400 truncate max-w-[110px] hidden sm:inline">
                  {currentTrack.youtubeChannel || currentTrack.officialLabel || "Official Channel"}
                </span>
              ) : (
                <span className="text-[10px] text-zinc-400 truncate max-w-[110px] hidden sm:inline">
                  {currentTrack.licenceName?.includes("CC") ? currentTrack.licenceName.match(/CC[^)]+/)?.[0] || "CC" : "Creator Auth"}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={() => toggleLike(currentTrack.id || currentTrack._id)}
            title={isLiked(currentTrack.id || currentTrack._id) ? "Remove from Liked" : "Save to Liked"}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white transition-all shrink-0"
          >
            <Heart
              className={`w-4 h-4 transition-transform duration-200 ${
                isLiked(currentTrack.id || currentTrack._id)
                  ? "text-emerald-400 fill-emerald-400 scale-110"
                  : "hover:scale-105"
              }`}
            />
          </button>
        </div>

        {/* Column 2: Controls & Scrubber Timeline (Center) */}
        <div className="hidden md:flex flex-col items-center w-2/4 max-w-2xl px-4">
          {/* Top Control Buttons */}
          <div className="flex items-center gap-5 mb-1.5">
            <button
              onClick={toggleShuffle}
              title={isShuffled ? "Shuffle Enabled" : "Shuffle Disabled"}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all relative ${
                isShuffled
                  ? "text-vasufy-primary"
                  : "text-vasufy-subdued hover:text-white"
              }`}
            >
              <Shuffle className="w-4 h-4" />
              {isShuffled && (
                <span className="w-1 h-1 rounded-full bg-vasufy-primary absolute bottom-0 left-1/2 -translate-x-1/2"></span>
              )}
            </button>

            <button
              onClick={prevTrack}
              title="Previous track"
              className="w-8 h-8 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:scale-110 transition-all"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              onClick={togglePlay}
              title={isPlaying ? "Pause" : "Play"}
              className={`w-10 h-10 rounded-full flex items-center justify-center shadow-play-btn hover:scale-105 active:scale-95 transition-all ${
                isYouTube
                  ? "bg-gradient-to-tr from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 text-white"
                  : "bg-gradient-to-tr from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black"
              }`}
            >
              {isPlaying ? (
                <Pause className={`w-5 h-5 ${isYouTube ? "fill-white text-white" : "fill-black text-black"}`} />
              ) : (
                <Play className={`w-5 h-5 ml-0.5 ${isYouTube ? "fill-white text-white" : "fill-black text-black"}`} />
              )}
            </button>

            <button
              onClick={nextTrack}
              title="Next track"
              className="w-8 h-8 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:scale-110 transition-all"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              onClick={cycleRepeat}
              title={`Repeat: ${repeatMode}`}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all relative ${
                repeatMode !== "off"
                  ? "text-vasufy-primary"
                  : "text-vasufy-subdued hover:text-white"
              }`}
            >
              {repeatMode === "one" ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
              {repeatMode !== "off" && (
                <span className="w-1 h-1 rounded-full bg-vasufy-primary absolute bottom-0 left-1/2 -translate-x-1/2"></span>
              )}
            </button>
          </div>

          {/* Bottom Timeline Scrubber */}
          <div className="w-full flex items-center gap-3 text-[11px] font-mono text-vasufy-subdued">
            <span className="w-8 text-right shrink-0">{formatTime(displayTime)}</span>
            <div className="relative flex-1 flex items-center group py-1.5">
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
                className="w-full h-1 bg-vasufy-cardHover rounded-full z-10"
                style={{
                  background: isYouTube
                    ? `linear-gradient(to right, #ef4444 ${progressPercent}%, #2e2e3d ${progressPercent}%)`
                    : `linear-gradient(to right, #10b981 ${progressPercent}%, #2e2e3d ${progressPercent}%)`
                }}
              />
            </div>
            <span className="w-8 text-left shrink-0">{formatTime(duration, true)}</span>
          </div>
        </div>

        {/* Column 3: Volume & Utility Controls (Right) */}
        <div className="hidden md:flex items-center justify-end gap-3 w-1/4 min-w-[140px] max-w-[340px]">
          {/* Dual Playback Source Selector Pill */}
          <PlaybackSourceSelector compact={false} />

          {/* Video Viewport Toggle for YouTube Mode */}
          {isYouTube && (
            <button
              onClick={() => setIsYouTubeDockOpen(prev => !prev)}
              title={isYouTubeDockOpen ? "Hide Video Window" : "Open Video Window"}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                isYouTubeDockOpen
                  ? "bg-red-500/20 text-red-400 border border-red-500/30"
                  : "text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover/50"
              }`}
            >
              <Tv className="w-4 h-4" />
            </button>
          )}

          {/* Play Queue Toggle with Upcoming Count Badge */}
          <button
            onClick={toggleQueue}
            title={upcomingCount > 0 ? `Play Queue (${upcomingCount} up next)` : "Play Queue"}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all relative ${
              isQueueOpen
                ? "bg-vasufy-cardHover text-vasufy-primary"
                : "text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover/50"
            }`}
          >
            <ListMusic className="w-4 h-4" />
            {upcomingCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-vasufy-primary text-black text-[9px] font-bold flex items-center justify-center leading-none">
                {upcomingCount > 99 ? '99+' : upcomingCount}
              </span>
            )}
          </button>

          {/* Volume Mute Toggle & Horizontal Slider */}
          <div className="flex items-center gap-2 group w-28 lg:w-32">
            <button
              onClick={toggleMute}
              title={isMuted ? "Unmute" : "Mute"}
              className="w-8 h-8 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white transition-colors"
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
      </footer>

      {/* Floating Picture-in-Picture YouTube Player for Desktop */}
      <YouTubePlayer />

      {/* Floating Playback Safety Toast */}
      {playbackAlert?.visible && (
        <div className="fixed bottom-24 left-1/2 transform -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-amber-950/90 border border-amber-500/40 text-amber-200 text-xs sm:text-sm font-medium shadow-2xl backdrop-blur-md flex items-center space-x-2 animate-fadeIn">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
          <span>{playbackAlert.message}</span>
        </div>
      )}

      {/* Full-Screen Mobile Player Sheet */}
      <MobilePlayerModal
        isOpen={isMobileModalOpen}
        onClose={() => setIsMobileModalOpen(false)}
      />
    </>
  );
};
