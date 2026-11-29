/**
 * Media Metadata and Asset Defense Utilities
 * Enforces fail-safe resolution for track cover artwork and duration
 * across all SONIQ UI components.
 */

export const SAFE_FALLBACK_COVER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' rx='8' fill='%2318181b'/%3E%3Ccircle cx='40' cy='40' r='24' fill='%2327272a' stroke='%233f3f46' stroke-width='2'/%3E%3Ccircle cx='40' cy='40' r='8' fill='%2318181b'/%3E%3Cpath d='M38 34v10a3 3 0 1 1-2-2.8V35h6v4' stroke='%2310b981' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";

export const DEFAULT_ARTIST_IMAGE =
  "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80";

/**
 * Checks whether a given URL points to a local machine address.
 */
export const isLocalhostUrl = (url) => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return /^(https?:)?\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(trimmed);
};

/**
 * Normalizes and sanitizes image URLs:
 * - Strips invalid strings ('undefined', 'null', whitespace)
 * - Detects localhost URLs: if the client is running on HTTPS or on a non-localhost host (production),
 *   replaces them with the safe fallback to prevent mixed content and broken asset requests.
 * - Preserves valid remote HTTPS CDN, Unsplash, YouTube, and Jamendo URLs.
 */
export const sanitizeImageUrl = (url, fallback = SAFE_FALLBACK_COVER) => {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') {
    return fallback;
  }

  if (isLocalhostUrl(trimmed)) {
    // If running in browser:
    if (typeof window !== 'undefined' && window.location) {
      const isClientLocal =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      const isHttps = window.location.protocol === 'https:';

      // Always reject localhost HTTP URLs on HTTPS (avoids Mixed Content),
      // and reject localhost URLs whenever client is deployed remotely.
      if (!isClientLocal || isHttps) {
        return fallback;
      }
    } else if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') {
      return fallback;
    }
  }

  return trimmed;
};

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
 * 1. Existing valid coverImage or image URL (sanitized against localhost leaks)
 * 2. YouTube official HQ thumbnail derived from videoId
 * 3. Safe local embedded SVG fallback
 * Guaranteed never to return /undefined or /null.
 */
export const getTrackCover = (track, fallback = SAFE_FALLBACK_COVER) => {
  if (!track) return fallback;
  const cover = track.coverImage || track.image;
  const sanitized = sanitizeImageUrl(cover, null);
  if (sanitized) {
    return sanitized;
  }
  const videoId = getTrackVideoId(track);
  if (videoId) {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  }
  return fallback;
};

/**
 * Resolves artist image with defensive fallback:
 * 1. Sanitized artist.image or artist.coverImage
 * 2. Unsplash default artist portrait fallback
 */
export const getArtistImage = (artist, fallback = DEFAULT_ARTIST_IMAGE) => {
  if (!artist) return fallback;
  const raw = artist.image || artist.coverImage;
  return sanitizeImageUrl(raw, fallback);
};

/**
 * Fail-safe error handler for <img> elements:
 * Switches broken network images to local safe SVG fallback
 * and cancels onError to prevent cascading request loops.
 */
export const handleCoverError = (e, fallback = SAFE_FALLBACK_COVER) => {
  if (e && e.currentTarget) {
    e.currentTarget.onerror = null;
    e.currentTarget.src = fallback;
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
