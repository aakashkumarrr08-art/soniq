import React from "react";
import { Disc3, AlertCircle } from "lucide-react";
import { YouTubeIcon } from "../common/YouTubeIcon";
import { usePlayer } from "../../context/PlayerContext";

/**
 * Clean, interactive Playback Source Selector component.
 * Displays available playback sources for currentTrack and allows
 * users to seamlessly switch between official YouTube Player and Direct Audio Player.
 * 
 * Rules:
 * - Both available: Displays dual-toggle pill with clearly highlighted active source.
 * - YouTube only: Displays YouTube Player indicator.
 * - Direct Audio only: Displays Direct Audio Player indicator.
 * - Neither available: Displays Source Unavailable warning.
 */
export const PlaybackSourceSelector = ({ compact = false }) => {
  const { currentTrack, activeSource, availableSources, switchPlaybackSource } = usePlayer();

  if (!currentTrack) return null;

  const { hasYouTube, hasDirectAudio, isDual, isNeither } = availableSources || {};

  // Case 1: Both Sources Available (Interactive Dual Toggle)
  if (isDual) {
    return (
      <div
        className={`inline-flex items-center p-0.5 rounded-full bg-zinc-900/90 border border-zinc-700/60 shadow-inner backdrop-blur-md ${
          compact ? "text-[10px]" : "text-xs"
        }`}
        role="group"
        aria-label="Playback Source Selector"
      >
        <button
          type="button"
          onClick={() => switchPlaybackSource("youtube")}
          title="Switch to Official YouTube Player"
          className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full transition-all duration-200 cursor-pointer ${
            activeSource === "youtube"
              ? "bg-gradient-to-r from-red-600 to-rose-600 text-white font-semibold shadow-sm scale-[1.02]"
              : "text-zinc-400 hover:text-white hover:bg-zinc-800/60"
          }`}
        >
          <YouTubeIcon className="w-3 h-3 fill-current shrink-0" />
          <span>YouTube</span>
        </button>

        <button
          type="button"
          onClick={() => switchPlaybackSource("direct_audio")}
          title="Switch to Direct Audio Player"
          className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full transition-all duration-200 cursor-pointer font-mono ${
            activeSource === "direct_audio"
              ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-black font-bold shadow-sm scale-[1.02]"
              : "text-zinc-400 hover:text-white hover:bg-zinc-800/60"
          }`}
        >
          <Disc3 className="w-3 h-3 shrink-0 animate-spin-slow" />
          <span>Direct Audio</span>
        </button>
      </div>
    );
  }

  // Case 2: YouTube Only Available
  if (hasYouTube) {
    return (
      <span
        title="Streaming via Official YouTube IFrame Player (Direct Audio not configured)"
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-950/80 text-red-400 border border-red-500/30 ${
          compact ? "text-[9px]" : "text-[10px]"
        }`}
      >
        <YouTubeIcon className="w-2.5 h-2.5 fill-current shrink-0" />
        <span>YouTube Player</span>
      </span>
    );
  }

  // Case 3: Direct Audio Only Available
  if (hasDirectAudio) {
    return (
      <span
        title="Streaming via HTML5 Direct Audio Player (YouTube video not attached)"
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 font-mono ${
          compact ? "text-[9px]" : "text-[10px]"
        }`}
      >
        <Disc3 className="w-2.5 h-2.5 shrink-0" />
        <span>Direct Audio</span>
      </span>
    );
  }

  // Case 4: Neither Source Available
  if (isNeither) {
    return (
      <span
        title="Playback source unavailable: Neither YouTube video nor direct audio stream is authorized and enabled."
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-amber-950/80 text-amber-300 border border-amber-500/30"
      >
        <AlertCircle className="w-2.5 h-2.5 shrink-0 text-amber-400" />
        <span>Source Unavailable</span>
      </span>
    );
  }

  return null;
};
