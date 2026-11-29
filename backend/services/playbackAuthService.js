/**
 * Central Playback Authorization & Sanitization Service
 * Enforces track-level playback licensing authorization across all public API entry points.
 * Dual Playback Mode Engine:
 * - Mode 1: Full Admin Control ('admin_control')
 *   All catalogue songs are playable by default under administrator authority.
 *   Internal licensing status, manual reviews, and document uploads are optional.
 * - Mode 2: Automatic Licensing ('auto_licensing')
 *   Strict automatic verification checks against CC deeds, provenance, and source permissions.
 *   Pending and restricted tracks are blocked from public streaming.
 */

import { LicensingPolicy } from "../models/LicensingPolicy.js";

// In-memory cached playback mode for synchronous O(1) authorization checks
let cachedPlaybackMode = "admin_control";
let isModeInitialized = false;

/**
 * Initialize playback mode from MongoDB on server startup.
 */
export const initPlaybackMode = async () => {
  try {
    const policy = await LicensingPolicy.getOrCreatePolicy();
    cachedPlaybackMode = policy.playbackMode || "admin_control";
    isModeInitialized = true;
    console.log(`[PlaybackAuthService] Initialized playback mode: "${cachedPlaybackMode}"`);
    return cachedPlaybackMode;
  } catch (err) {
    console.warn(`[PlaybackAuthService] Failed to load playback mode from DB, fallback to "admin_control":`, err.message);
    cachedPlaybackMode = "admin_control";
    return cachedPlaybackMode;
  }
};

/**
 * Returns the currently active playback mode ('admin_control' or 'auto_licensing').
 */
export const getActivePlaybackMode = () => cachedPlaybackMode;

/**
 * Updates and persists the active playback mode in MongoDB.
 * @param {'admin_control' | 'auto_licensing'} mode
 * @param {Object} [updatedByUser]
 */
export const setActivePlaybackMode = async (mode, updatedByUser = null) => {
  if (!["admin_control", "auto_licensing"].includes(mode)) {
    throw new Error(`Invalid playback mode: "${mode}". Must be "admin_control" or "auto_licensing".`);
  }
  const policy = await LicensingPolicy.getOrCreatePolicy();
  policy.playbackMode = mode;
  if (updatedByUser && updatedByUser._id) {
    policy.updatedBy = updatedByUser._id;
  }
  await policy.save();
  cachedPlaybackMode = mode;
  isModeInitialized = true;
  return policy;
};

/**
 * Checks whether a track is authorized for playback under the active mode.
 * 
 * Rules:
 * 1. Admin disable control: If adminPlaybackEnabled === false, track is blocked in both modes.
 * 2. Copyright takedowns: verificationStatus === "restricted" is blocked in both modes.
 * 3. Mode 1 (Full Admin Control):
 *    - All catalogue songs with playable stream or YouTube embed are authorized by default.
 *    - Internal pending/unverified status does not block.
 *    - Document/PDF uploads are optional.
 * 4. Mode 2 (Automatic Licensing):
 *    - Pending, unverified, or unconfirmed tracks are blocked until verified.
 * 
 * @param {Object} song - The song document or plain object.
 * @param {Object} [user] - The authenticated user (if any).
 * @param {'admin_control'|'auto_licensing'} [modeOverride] - Optional mode override.
 */
export const authorizeTrackPlayback = (song, user = null, modeOverride = null) => {
  if (!song) {
    return {
      authorized: false,
      reason: "SONG_NOT_FOUND",
      message: "Track does not exist in the catalogue."
    };
  }

  // 1. Admin Individual Disable Control (applies to both Mode 1 and Mode 2)
  if (song.adminPlaybackEnabled === false) {
    return {
      authorized: false,
      reason: "ADMIN_DISABLED",
      message: "Public playback is disabled by an administrator for this track."
    };
  }

  // 2. Strictly block restricted tracks (copyright takedowns / confirmed removal requests / illegal copies)
  const isRestricted = 
    song.verificationStatus === "restricted" || 
    song.isTakedown === true || 
    song.takedownRequested === true || 
    song.copyrightTakedown === true ||
    song.status === "restricted" ||
    song.licensingClassification === "RESTRICTED";

  if (isRestricted) {
    return {
      authorized: false,
      reason: "PLAYBACK_RESTRICTED",
      message: "Public playback is strictly prohibited. This track is restricted due to lack of copyright clearance, takedown request, or confirmed copyright restriction."
    };
  }

  const activeMode = modeOverride || cachedPlaybackMode;

  // ==========================================================
  // MODE 1: FULL ADMIN CONTROL
  // ==========================================================
  if (activeMode === "admin_control") {
    // In Mode 1, all catalogue songs become playable by default regardless of internal SONIQ licensing status.
    // Internal licensing verification is optional. PDF upload is optional. Manual review is optional.

    const ytEnabled = song.playbackSources?.youtube?.enabled !== false;
    const audioEnabled = song.playbackSources?.directAudio?.enabled !== false;

    const vid = song.youtubeVideoId || song.videoId || song.playbackSources?.youtube?.videoId;
    const hasValidYt = ytEnabled && vid && typeof vid === "string" && vid.trim().length === 11 && song.embeddable !== false;

    const audioStream = song.streamUrl || song.audioUrl || song.playbackSources?.directAudio?.audioUrl;
    const hasValidAudio = audioEnabled && audioStream && typeof audioStream === "string" && audioStream.trim() !== "";

    if (hasValidYt && hasValidAudio) {
      const preferred = song.playbackSources?.preferredSource;
      const method = preferred === 'direct_audio' ? 'direct_cdn_stream' : 'official_youtube_embed';
      return {
        authorized: true,
        playbackMethod: method,
        youtubeVideoId: vid.trim(),
        youtubeChannel: song.youtubeChannel || "",
        officialLabel: song.officialLabel || "",
        hasDualSource: true
      };
    }

    // A. Official YouTube Embed
    if (hasValidYt) {
      return {
        authorized: true,
        playbackMethod: "official_youtube_embed",
        youtubeVideoId: vid.trim(),
        youtubeChannel: song.youtubeChannel || "",
        officialLabel: song.officialLabel || ""
      };
    }

    if ((song.permittedStreamingMethod === "official_youtube_embed" || song.youtubeVideoId) && song.embeddable === false && !hasValidAudio) {
      return {
        authorized: false,
        reason: "YOUTUBE_EMBED_DISABLED",
        message: "External embedding is disabled by the content owner."
      };
    }

    // B. Native Audio Direct Stream (Jamendo, Audius, Admin Uploads, Archive.org, Local)
    if (hasValidAudio) {
      const method = (song.permittedStreamingMethod && song.permittedStreamingMethod !== 'unconfirmed' && song.permittedStreamingMethod !== 'none')
        ? song.permittedStreamingMethod
        : "direct_cdn_stream";

      return {
        authorized: true,
        playbackMethod: method
      };
    }

    return {
      authorized: false,
      reason: "NO_STREAM_URL",
      message: "No audio stream or YouTube ID is available for this track."
    };
  }

  // ==========================================================
  // MODE 2: AUTOMATIC LICENSING
  // ==========================================================
  // In Mode 2, strict automatic licensing criteria apply.
  if (song.verificationStatus === "pending" || song.licensingClassification === "PENDING_LABEL_CLEARANCE" || song.licensingClassification === "INCOMPLETE_PROVENANCE") {
    return {
      authorized: false,
      reason: "PENDING_LICENSING_REVIEW",
      message: "Public playback is unavailable. This track is pending manual licensing, label clearance, or provenance review."
    };
  }

  if (song.verificationStatus !== "verified") {
    return {
      authorized: false,
      reason: "UNVERIFIED",
      message: "Public playback is unavailable. Track verification status is not verified."
    };
  }

  if (song.playbackPermitted !== true) {
    return {
      authorized: false,
      reason: "PLAYBACK_NOT_PERMITTED",
      message: "Playback has not been permitted for this track."
    };
  }

  const validMethods = ["direct_cdn_stream", "creator_authorized", "official_youtube_embed"];
  if (!validMethods.includes(song.permittedStreamingMethod)) {
    return {
      authorized: false,
      reason: "INVALID_STREAMING_METHOD",
      message: "No permitted streaming method is confirmed for this track."
    };
  }

  if (song.permittedStreamingMethod === "official_youtube_embed") {
    const vid = song.youtubeVideoId;
    if (!vid || typeof vid !== "string" || !/^[a-zA-Z0-9_-]{11}$/.test(vid.trim())) {
      return {
        authorized: false,
        reason: "INVALID_YOUTUBE_VIDEO_ID",
        message: "Track lacks a valid 11-character YouTube video ID."
      };
    }

    if (song.embeddable === false) {
      return {
        authorized: false,
        reason: "YOUTUBE_EMBED_DISABLED",
        message: "External embedding is disabled by the content owner or copyright holder."
      };
    }

    if (!song.sourceUrl) {
      return {
        authorized: false,
        reason: "INCOMPLETE_PROVENANCE",
        message: "Official channel or source URL provenance is missing from track record."
      };
    }

    return {
      authorized: true,
      playbackMethod: "official_youtube_embed",
      youtubeVideoId: vid.trim(),
      youtubeChannel: song.youtubeChannel || "",
      officialLabel: song.officialLabel || ""
    };
  }

  const audioStream = song.streamUrl || song.audioUrl;
  if (!audioStream || typeof audioStream !== "string" || audioStream.trim() === "") {
    return {
      authorized: false,
      reason: "NO_STREAM_URL",
      message: "No audio stream URL is available for this track."
    };
  }

  if (song.source === 'admin_upload' || song.isDirectAdminUpload) {
    return {
      authorized: true,
      playbackMethod: song.permittedStreamingMethod || "direct_cdn_stream"
    };
  }

  if (!song.licenceUrl || !song.sourceUrl) {
    return {
      authorized: false,
      reason: "INCOMPLETE_PROVENANCE",
      message: "Licence deed URL or source URL is missing from track record."
    };
  }

  return {
    authorized: true,
    playbackMethod: song.permittedStreamingMethod
  };
};

/**
 * Sanitizes a song record for audience responses.
 * 
 * - In Mode 1 (Full Admin Control): Songs authorized by admin control retain audioUrl,
 *   streamUrl, and isPlayable: true for public listeners.
 * - In Mode 2 (Automatic Licensing): Non-verified tracks have audioUrl stripped and isPlayable: false.
 * - Administrators always receive the full document.
 * 
 * @param {Object} songDoc - Mongoose document or plain JS object.
 * @param {Object} [user] - Requesting user.
 * @param {'admin_control'|'auto_licensing'} [modeOverride] - Optional mode override.
 * @returns {Object} Sanitized song object.
 */
export const sanitizeSongForAudience = (songDoc, user = null, modeOverride = null) => {
  if (!songDoc) return null;

  const song = typeof songDoc.toObject === "function" ? songDoc.toObject() : { ...songDoc };
  if (song._id) {
    song.id = song._id.toString();
  }

  const auth = authorizeTrackPlayback(song, user, modeOverride);
  const isAdmin = user && user.role === "admin";

  song.isPlayable = auth.authorized;
  song.adminPlaybackEnabled = song.adminPlaybackEnabled !== false;

  const activeMode = modeOverride || cachedPlaybackMode;
  const ytEnabled = song.playbackSources?.youtube?.enabled !== false;
  const audioEnabled = song.playbackSources?.directAudio?.enabled !== false;

  const vid = (song.youtubeVideoId || song.videoId || song.playbackSources?.youtube?.videoId || "").trim();
  const hasYT = Boolean(
    auth.authorized &&
    ytEnabled &&
    song.embeddable !== false &&
    vid.length === 11 &&
    /^[a-zA-Z0-9_-]{11}$/.test(vid) &&
    (activeMode === "admin_control" || (song.verificationStatus === "verified" && song.playbackPermitted))
  );

  const audioStream = (song.streamUrl || song.audioUrl || song.playbackSources?.directAudio?.audioUrl || "").trim();
  const hasAudio = Boolean(
    auth.authorized &&
    audioEnabled &&
    audioStream.length > 0 &&
    (activeMode === "admin_control" || (song.verificationStatus === "verified" && song.playbackPermitted && (song.source === "admin_upload" || song.isDirectAdminUpload || song.permittedStreamingMethod !== "official_youtube_embed")))
  );

  song.availableSources = {
    youtube: hasYT,
    directAudio: hasAudio,
    both: hasYT && hasAudio,
    neither: !hasYT && !hasAudio,
  };

  if (!song.playbackSources) {
    song.playbackSources = {
      youtube: { enabled: ytEnabled, status: hasYT ? 'available' : 'unavailable', videoId: vid || null },
      directAudio: { enabled: audioEnabled, status: hasAudio ? 'available' : 'unavailable', audioUrl: audioStream || null },
      preferredSource: 'auto',
    };
  } else {
    song.playbackSources = {
      ...song.playbackSources,
      youtube: {
        ...(song.playbackSources.youtube || {}),
        enabled: ytEnabled,
        status: hasYT ? 'available' : 'unavailable',
        videoId: vid || song.playbackSources.youtube?.videoId || null,
      },
      directAudio: {
        ...(song.playbackSources.directAudio || {}),
        enabled: audioEnabled,
        status: hasAudio ? 'available' : 'unavailable',
        audioUrl: audioStream || song.playbackSources.directAudio?.audioUrl || null,
      },
      preferredSource: song.playbackSources.preferredSource || 'auto',
    };
  }

  if (auth.authorized) {
    // If both sources are disabled/unavailable, song cannot actually play
    if (!hasYT && !hasAudio) {
      song.isPlayable = false;
      song.playbackBlockedReason = "NO_ACTIVE_SOURCE";
      song.playbackBlockedMessage = "No enabled playback source is currently available for this track.";
      if (!isAdmin) {
        song.audioUrl = "";
        song.streamUrl = "";
        song.youtubeVideoId = "";
      }
      return song;
    }

    song.isPlayable = true;
    song.playbackBlockedReason = null;
    song.playbackBlockedMessage = null;

    if (activeMode === "admin_control" && (song.verificationStatus === "pending" || song.verificationStatus === "unverified" || song.licensingClassification === "PENDING_LABEL_CLEARANCE" || song.licensingClassification === "INCOMPLETE_PROVENANCE")) {
      song.playbackModeNotice = "PLAYABLE IN MODE 1 — LICENSING REVIEW PENDING";
    }

    if (hasYT) {
      song.youtubeVideoId = vid;
      song.youtubeChannel = song.youtubeChannel || auth.youtubeChannel || "";
      song.officialLabel = song.officialLabel || auth.officialLabel || "";
    } else if (!isAdmin) {
      song.youtubeVideoId = "";
    }

    if (hasAudio) {
      song.audioUrl = audioStream;
      song.streamUrl = audioStream;
    } else if (!isAdmin) {
      song.audioUrl = "";
      song.streamUrl = "";
    }

    // Determine default playback method according to preference or availability
    const pref = song.playbackSources?.preferredSource;
    if (pref === 'direct_audio' && hasAudio) {
      song.playbackMethod = song.permittedStreamingMethod !== 'official_youtube_embed' ? (song.permittedStreamingMethod || 'direct_cdn_stream') : 'direct_cdn_stream';
    } else if (pref === 'youtube' && hasYT) {
      song.playbackMethod = 'official_youtube_embed';
    } else if (hasYT) {
      song.playbackMethod = 'official_youtube_embed';
    } else if (hasAudio) {
      song.playbackMethod = song.permittedStreamingMethod || 'direct_cdn_stream';
    } else {
      song.playbackMethod = auth.playbackMethod;
    }

    return song;
  }

  song.playbackBlockedReason = auth.reason;
  song.playbackBlockedMessage = auth.message;

  if (!isAdmin) {
    song.audioUrl = "";
    song.streamUrl = "";
    song.youtubeVideoId = "";
  }

  return song;
};

/**
 * Sanitizes an array of song records for audience responses.
 * 
 * @param {Array} songDocs - Array of song documents or objects.
 * @param {Object} [user] - Requesting user.
 * @param {'admin_control'|'auto_licensing'} [modeOverride] - Optional mode override.
 * @returns {Array} Array of sanitized song objects.
 */
export const sanitizeSongListForAudience = (songDocs, user = null, modeOverride = null) => {
  if (!Array.isArray(songDocs)) return [];
  return songDocs.map(s => sanitizeSongForAudience(s, user, modeOverride)).filter(Boolean);
};
