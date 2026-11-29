/**
 * Media Metadata and Asset Defense Utilities
 * Enforces fail-safe resolution for track cover artwork and duration
 * across all SONIQ UI components.
 */

export const SAFE_FALLBACK_COVER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' rx='8' fill='%2318181b'/%3E%3Ccircle cx='40' cy='40' r='24' fill='%2327272a' stroke='%233f3f46' stroke-width='2'/%3E%3Ccircle cx='40' cy='40' r='8' fill='%2318181b'/%3E%3Cpath d='M38 34v10a3 3 0 1 1-2-2.8V35h6v4' stroke='%2310b981' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";

/**
 * Safely extracts a YouTube video ID if valid
 */
export const getTrackVideoId = (track) => {
  if (!track) return null;
  const vid = track.youtubeVideoId || track.videoId || track.playbackSources?.youtube?.videoId;
  if (typeof vid === 'string' && vid.trim() && vid !== 'undefined' && vid !== 'null') {
    return vid.trim();
  }
  return null;
};

/**
 * Resolves track cover artwork with defensive multi-tier fallback:
 * 1. Existing valid coverImage or image URL
 * 2. YouTube official HQ thumbnail derived from videoId
 * 3. Safe local embedded SVG fallback
 * Guaranteed never to return /undefined or /null.
 */
export const getTrackCover = (track) => {
  if (!track) return SAFE_FALLBACK_COVER;
  const cover = track.coverImage || track.image;
  if (typeof cover === 'string' && cover.trim() && cover !== 'undefined' && cover !== 'null') {
    return cover.trim();
  }
  const videoId = getTrackVideoId(track);
  if (videoId) {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  }
  return SAFE_FALLBACK_COVER;
};

/**
 * Fail-safe error handler for <img> elements:
 * Switches broken network images to local safe SVG fallback
 * and cancels onError to prevent cascading request loops.
 */
export const handleCoverError = (e) => {
  if (e && e.currentTarget) {
    e.currentTarget.onerror = null;
    e.currentTarget.src = SAFE_FALLBACK_COVER;
  }
};

/**
 * Formats a duration in seconds to "m:ss"
 * Returns "--:--" for non-positive or invalid seconds.
 */
export const formatDuration = (seconds) => {
  if (typeof seconds !== 'number' || isNaN(seconds) || seconds <= 0) {
    return '--:--';
  }
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

/**
 * Resolves display duration for a track:
 * - If current track and live duration > 0, formats live duration
 * - If track has non-zero durationFormatted, uses it
 * - If track has positive numeric duration, formats it
 * - Otherwise displays "--:--" (never fabricates or guesses)
 */
export const resolveTrackDuration = (track, liveDuration = null, isCurrent = false) => {
  if (isCurrent && typeof liveDuration === 'number' && liveDuration > 0) {
    return formatDuration(liveDuration);
  }
  if (
    track?.durationFormatted &&
    track.durationFormatted !== '0:00' &&
    track.durationFormatted !== '00:00' &&
    track.durationFormatted !== 'undefined'
  ) {
    return track.durationFormatted;
  }
  if (typeof track?.duration === 'number' && track.duration > 0) {
    return formatDuration(track.duration);
  }
  return '--:--';
};
