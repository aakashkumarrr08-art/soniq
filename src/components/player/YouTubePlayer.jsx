import React, { useEffect, useRef, useState, useCallback } from "react";
import { X, Maximize2, Minimize2, AlertTriangle, ShieldCheck } from "lucide-react";
import { YouTubeIcon } from "../common/YouTubeIcon";
import { usePlayer } from "../../context/PlayerContext";

/**
 * Loads the official YouTube IFrame Player API script singleton.
 */
let ytApiPromise = null;
const loadYouTubeIframeApi = () => {
  if (typeof window === "undefined") return Promise.reject(new Error("Window undefined"));
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (!ytApiPromise) {
    ytApiPromise = new Promise((resolve) => {
      // Polling interval fallback in case window.YT is ready or onYouTubeIframeAPIReady already fired
      const poll = setInterval(() => {
        if (window.YT && window.YT.Player) {
          clearInterval(poll);
          resolve(window.YT);
        }
      }, 100);

      const existingTag = document.getElementById("vasufy-youtube-iframe-api");
      if (!existingTag) {
        const tag = document.createElement("script");
        tag.id = "vasufy-youtube-iframe-api";
        tag.src = "https://www.youtube.com/iframe_api";
        const firstScriptTag = document.getElementsByTagName("script")[0];
        firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
      }
      const previousCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previousCallback === "function") {
          previousCallback();
        }
        clearInterval(poll);
        resolve(window.YT);
      };
    });
  }
  return ytApiPromise;
};

/**
 * Responsive Official YouTube Player Component
 * Enforces YouTube ToS compliance:
 * - Visible video viewport with standard 16:9 aspect ratio
 * - Official branding, advertisements and playback controls preserved
 * - No audio extraction, no background playback, no offline downloads
 * - Fail-closed error handling for non-embeddable or restricted content
 * 
 * @param {{ isEmbeddedModal?: boolean }} props
 */
export const YouTubePlayer = ({ isEmbeddedModal = false }) => {
  const {
    currentTrack,
    playbackMode,
    isPlaying,
    setIsPlaying,
    setCurrentTime,
    setDuration,
    volume,
    isMuted,
    nextTrack,
    handleTrackEnd,
    setPlaybackAlert,
    isYouTubeDockOpen,
    setIsYouTubeDockOpen,
    registerYtController
  } = usePlayer();

  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const timePollIntervalRef = useRef(null);
  const [isApiReady, setIsApiReady] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [playerError, setPlayerError] = useState(null);

  const videoId = currentTrack?.youtubeVideoId || currentTrack?.videoId;
  const isYouTubeTrack = (playbackMode === "youtube" || currentTrack?.provider === "youtube" || currentTrack?.source === "youtube_official" || currentTrack?.permittedStreamingMethod === "official_youtube_embed") && Boolean(videoId);

  // Stable refs to eliminate stale closure in YouTube Player events
  const handleStateChangeRef = useRef(null);
  const handleErrorRef = useRef(null);

  // Clear time tracking polling
  const clearTimePolling = () => {
    if (timePollIntervalRef.current) {
      clearInterval(timePollIntervalRef.current);
      timePollIntervalRef.current = null;
    }
  };

  // Start polling current time when video is playing
  const startTimePolling = useCallback(() => {
    clearTimePolling();
    timePollIntervalRef.current = setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === "function") {
        try {
          const t = playerRef.current.getCurrentTime();
          if (typeof t === "number" && !isNaN(t)) {
            setCurrentTime(t);
          }
        } catch (e) {}
      }
    }, 400);
  }, [setCurrentTime]);

  // Handle YouTube Player State Changes
  const handleStateChange = useCallback((event) => {
    if (!window.YT) return;
    const state = event.data;

    if (state === window.YT.PlayerState.PLAYING) {
      setIsPlaying(true);
      setPlayerError(null);
      startTimePolling();
      if (playerRef.current && typeof playerRef.current.getDuration === "function") {
        const d = playerRef.current.getDuration();
        if (d && d > 0) setDuration(d);
      }
    } else if (state === window.YT.PlayerState.CUED) {
      if (playerRef.current && typeof playerRef.current.getDuration === "function") {
        const d = playerRef.current.getDuration();
        if (d && d > 0) setDuration(d);
      }
    } else if (state === window.YT.PlayerState.PAUSED) {
      setIsPlaying(false);
      clearTimePolling();
    } else if (state === window.YT.PlayerState.ENDED) {
      setIsPlaying(false);
      clearTimePolling();
      // Delegate to central handleTrackEnd logic (respects Repeat One, Repeat All, etc.)
      handleTrackEnd();
    }
  }, [setIsPlaying, setDuration, handleTrackEnd, startTimePolling]);

  useEffect(() => {
    handleStateChangeRef.current = handleStateChange;
  }, [handleStateChange]);

  // Handle YouTube Error Events (Fail-Closed Safety)
  const handleError = useCallback((event) => {
    clearTimePolling();
    setIsPlaying(false);
    const errorCode = event.data;
    let errorMsg = "YouTube playback encountered an error.";

    if (errorCode === 2) {
      errorMsg = "Invalid YouTube video ID format.";
    } else if (errorCode === 5) {
      errorMsg = "HTML5 player error on YouTube stream.";
    } else if (errorCode === 100) {
      errorMsg = "Video not found, removed, or marked private by content owner.";
    } else if (errorCode === 101 || errorCode === 150) {
      errorMsg = "External embedding disabled by copyright owner or record label.";
    } else if (errorCode === 153) {
      errorMsg = "Video playback restricted on current domain (YouTube configuration error 153).";
    }

    setPlayerError(errorMsg);
    setPlaybackAlert({
      visible: true,
      message: `${errorMsg} (Code ${errorCode})`,
      type: "warning"
    });
    setTimeout(() => {
      setPlaybackAlert(prev => ({ ...prev, visible: false }));
    }, 6000);
  }, [setIsPlaying, setPlaybackAlert]);

  useEffect(() => {
    handleErrorRef.current = handleError;
  }, [handleError]);

  // Register controller methods with PlayerContext
  useEffect(() => {
    const controller = {
      play: () => {
        if (playerRef.current && typeof playerRef.current.playVideo === "function") {
          playerRef.current.playVideo();
        }
      },
      pause: () => {
        if (playerRef.current && typeof playerRef.current.pauseVideo === "function") {
          playerRef.current.pauseVideo();
        }
      },
      seek: (seconds) => {
        if (playerRef.current && typeof playerRef.current.seekTo === "function") {
          playerRef.current.seekTo(seconds, true);
        }
      },
      setVolume: (vol) => {
        if (playerRef.current && typeof playerRef.current.setVolume === "function") {
          playerRef.current.setVolume(Math.round(vol * 100));
        }
      },
      mute: () => {
        if (playerRef.current && typeof playerRef.current.mute === "function") {
          playerRef.current.mute();
        }
      },
      unMute: () => {
        if (playerRef.current && typeof playerRef.current.unMute === "function") {
          playerRef.current.unMute();
        }
      }
    };

    if (typeof registerYtController === "function") {
      registerYtController(controller);
    }
  }, [registerYtController]);

  // Load IFrame API on mount
  useEffect(() => {
    let mounted = true;
    loadYouTubeIframeApi().then(() => {
      if (mounted) setIsApiReady(true);
    }).catch(err => {
      console.error("[YouTubePlayer] Failed to load IFrame API:", err);
    });
    return () => {
      mounted = false;
      clearTimePolling();
    };
  }, []);

  // Initialize or re-cue player when videoId changes
  useEffect(() => {
    if (!isApiReady || !isYouTubeTrack || !videoId || !containerRef.current) return;

    const iframe = playerRef.current?.getIframe?.();
    const isLive = iframe && document.body.contains(iframe);

    if (!playerRef.current || !isLive) {
      // Clean up orphaned or unmounted player
      if (playerRef.current && typeof playerRef.current.destroy === "function") {
        try { playerRef.current.destroy(); } catch (e) {}
      }

      // Instantiate new player
      try {
        playerRef.current = new window.YT.Player(containerRef.current, {
          videoId,
          playerVars: {
            autoplay: isPlaying ? 1 : 0,
            controls: 1, // Official YouTube player controls
            modestbranding: 0, // Preserve official YouTube branding
            rel: 0,
            origin: window.location.origin,
            enablejsapi: 1,
            playsinline: 1,
            fs: 1
          },
          events: {
            onReady: (event) => {
              if (volume !== undefined && typeof event.target.setVolume === "function") {
                event.target.setVolume(Math.round(volume * 100));
              }
              if (isMuted && typeof event.target.mute === "function") {
                event.target.mute();
              }
              if (typeof event.target.getDuration === "function") {
                const d = event.target.getDuration();
                if (d && d > 0) setDuration(d);
              }
              if (isPlaying && typeof event.target.playVideo === "function") {
                event.target.playVideo();
              }
            },
            onStateChange: (event) => {
              handleStateChangeRef.current?.(event);
            },
            onError: (event) => {
              handleErrorRef.current?.(event);
            }
          }
        });
      } catch (e) {
        console.error("[YouTubePlayer] Init error:", e);
      }
    } else if (typeof playerRef.current.loadVideoById === "function") {
      // Video changed on existing instance
      try {
        if (isPlaying) {
          playerRef.current.loadVideoById(videoId);
        } else {
          playerRef.current.cueVideoById(videoId);
        }
      } catch (e) {
        console.warn("[YouTubePlayer] Update error:", e);
      }
    }
  }, [isApiReady, isYouTubeTrack, videoId, isYouTubeDockOpen]);

  // Synchronize external isPlaying state
  useEffect(() => {
    if (!playerRef.current) return;
    try {
      if (isPlaying) {
        if (typeof playerRef.current.playVideo === "function" && playerRef.current.getPlayerState?.() !== window.YT.PlayerState.PLAYING) {
          playerRef.current.playVideo();
        }
      } else {
        if (typeof playerRef.current.pauseVideo === "function" && playerRef.current.getPlayerState?.() === window.YT.PlayerState.PLAYING) {
          playerRef.current.pauseVideo();
        }
      }
    } catch (e) {}
  }, [isPlaying]);

  // Synchronize volume and mute
  useEffect(() => {
    if (!playerRef.current) return;
    try {
      if (isMuted) {
        playerRef.current.mute?.();
      } else {
        playerRef.current.unMute?.();
        playerRef.current.setVolume?.(Math.round(volume * 100));
      }
    } catch (e) {}
  }, [volume, isMuted]);

  // Closing the viewport pauses playback to prevent non-compliant hidden background audio
  const handleCloseDock = () => {
    setIsPlaying(false);
    if (playerRef.current && typeof playerRef.current.pauseVideo === "function") {
      playerRef.current.pauseVideo();
    }
    setIsYouTubeDockOpen(false);
  };

  if (!isYouTubeTrack) return null;

  // Render mode 1: Embedded directly within MobilePlayerModal
  if (isEmbeddedModal) {
    return (
      <div className="w-full flex flex-col items-center">
        {/* Verification & Compliance Badge */}
        <div className="w-full max-w-[340px] mb-2 px-3 py-1.5 rounded-lg bg-red-950/40 border border-red-500/30 flex items-center justify-between text-xs text-red-200">
          <div className="flex items-center gap-1.5">
            <YouTubeIcon className="w-4 h-4 text-red-500 fill-current" />
            <span className="font-semibold text-[11px] uppercase tracking-wider">Official YouTube Player</span>
          </div>
          <span className="text-[10px] text-zinc-400 font-mono flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-400" />
            Licensed Embed
          </span>
        </div>

        {/* 16:9 Official YouTube Video Container */}
        <div className="relative aspect-video w-full max-w-[340px] rounded-2xl overflow-hidden shadow-2xl border border-red-500/20 bg-black">
          <div ref={containerRef} className="w-full h-full" />
          {playerError && (
            <div className="absolute inset-0 bg-black/90 p-4 flex flex-col items-center justify-center text-center text-rose-300 text-xs">
              <AlertTriangle className="w-6 h-6 text-rose-400 mb-2" />
              <p className="font-semibold">{playerError}</p>
              <p className="text-[10px] text-zinc-400 mt-1">Playback blocked safely per YouTube copyright policies.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Render mode 2: Floating Picture-in-Picture dock for Desktop (Container stays mounted to avoid black screen)
  return (
    <>
      <div
        className={`hidden md:flex flex-col fixed z-50 bg-zinc-950/95 border border-red-500/30 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-xl transition-all duration-300 ${
          isYouTubeDockOpen
            ? "pointer-events-auto opacity-100 translate-y-0"
            : "pointer-events-none opacity-0 translate-y-4 scale-95"
        } ${
          isExpanded
            ? "bottom-24 right-6 w-[540px]"
            : "bottom-24 right-6 w-[360px]"
        }`}
      >
      {/* Top Drag & Control Bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-gradient-to-r from-red-950/80 to-zinc-900 border-b border-white/10 select-none">
        <div className="flex items-center gap-2 min-w-0 pr-2">
          <YouTubeIcon className="w-4 h-4 text-red-500 fill-current shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {currentTrack.title}
            </p>
            <p className="text-[10px] text-red-300 truncate">
              {currentTrack.youtubeChannel || currentTrack.officialLabel || currentTrack.artist} • Official Embed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setIsExpanded(prev => !prev)}
            title={isExpanded ? "Collapse View" : "Expand View"}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={handleCloseDock}
            title="Close Video (Pauses Playback)"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 16:9 Official YouTube Video Container */}
      <div className="relative aspect-video w-full bg-black">
        <div ref={containerRef} className="w-full h-full" />
        {playerError && (
          <div className="absolute inset-0 bg-black/95 p-4 flex flex-col items-center justify-center text-center text-rose-300 text-xs">
            <AlertTriangle className="w-6 h-6 text-rose-400 mb-2" />
            <p className="font-semibold">{playerError}</p>
            <p className="text-[10px] text-zinc-400 mt-1">Playback safely halted per YouTube licensing rules.</p>
          </div>
        )}
      </div>

      {/* Compliance Notice Footer */}
      <div className="px-3 py-1.5 bg-black/80 flex items-center justify-between text-[10px] text-zinc-400 border-t border-white/5 font-mono">
        <span className="flex items-center gap-1 text-emerald-400">
          <ShieldCheck className="w-3 h-3" />
          YouTube ToS Compliant
        </span>
        <span>Standard Controls Active</span>
      </div>
    </div>

    {/* Floating Reopen Button when Dock is Closed */}
    {!isYouTubeDockOpen && (
      <button
        onClick={() => {
          setIsYouTubeDockOpen(true);
          setIsPlaying(true);
          if (playerRef.current && typeof playerRef.current.playVideo === "function") {
            playerRef.current.playVideo();
          }
        }}
        title="Open YouTube Video Viewport"
        className="hidden md:flex fixed bottom-24 right-6 z-50 items-center gap-2 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs shadow-2xl backdrop-blur-md transition-all hover:scale-105 active:scale-95 border border-red-400/40"
      >
        <YouTubeIcon className="w-4 h-4 fill-current" />
        <span>Watch Official Video</span>
      </button>
    )}
  </>
  );
};
