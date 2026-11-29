/**
 * Official YouTube Source & Embed Verification Service
 * Validates YouTube video IDs against the official oEmbed API and verifies embedding permissions.
 * Fail-closed: Never treats presence of a video ID alone as proof of authorization or embeddability.
 */

import axios from "axios";

/**
 * Validates whether a given string is a valid YouTube 11-character video ID.
 * @param {string} videoId 
 * @returns {boolean}
 */
export const validateVideoIdFormat = (videoId) => {
  if (!videoId || typeof videoId !== "string") return false;
  return /^[a-zA-Z0-9_-]{11}$/.test(videoId.trim());
};

/**
 * Verifies a single YouTube video ID against the official YouTube oEmbed API.
 * Detects whether the video is active, embeddable, deleted, private, or non-embeddable.
 * 
 * @param {string} rawVideoId 
 * @returns {Promise<{
 *   videoId: string,
 *   isValid: boolean,
 *   embeddable: boolean,
 *   status: string,
 *   title?: string,
 *   channelTitle?: string,
 *   channelUrl?: string,
 *   thumbnailUrl?: string,
 *   providerName?: string,
 *   message: string,
 *   verifiedAt: string
 * }>}
 */
export const verifyYouTubeVideo = async (rawVideoId) => {
  const verifiedAt = new Date().toISOString();
  const videoId = typeof rawVideoId === "string" ? rawVideoId.trim() : "";

  if (!validateVideoIdFormat(videoId)) {
    return {
      videoId,
      isValid: false,
      embeddable: false,
      status: "invalid_id_format",
      message: "Video ID must be exactly 11 characters alphanumeric/hyphen/underscore.",
      verifiedAt
    };
  }

  const oembedUrl = "https://www.youtube.com/oembed?url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + videoId) + "&format=json";

  try {
    const response = await axios.get(oembedUrl, {
      timeout: 8000,
      headers: {
        "User-Agent": "VASUFY-Licensing-Engine/1.0 (+https://vasufy.app)"
      }
    });

    if (response.status === 200 && response.data) {
      const data = response.data;
      return {
        videoId,
        isValid: true,
        embeddable: true,
        status: "embeddable_active",
        title: data.title || "",
        channelTitle: data.author_name || "",
        channelUrl: data.author_url || "",
        thumbnailUrl: data.thumbnail_url || ("https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg"),
        providerName: data.provider_name || "YouTube",
        message: "Video is active, verified official source, and embedding is enabled.",
        verifiedAt
      };
    }

    return {
      videoId,
      isValid: false,
      embeddable: false,
      status: "unexpected_status",
      message: "Unexpected response status: " + response.status,
      verifiedAt
    };
  } catch (error) {
    if (error.response) {
      const status = error.response.status;
      if (status === 401 || status === 403) {
        return {
          videoId,
          isValid: true,
          embeddable: false,
          status: "embedding_disabled",
          message: "The owner of this video has disabled external embedding, or access is restricted.",
          verifiedAt
        };
      }
      if (status === 404) {
        return {
          videoId,
          isValid: false,
          embeddable: false,
          status: "not_found_or_private",
          message: "Video not found, removed, or set to private on YouTube.",
          verifiedAt
        };
      }
      if (status === 400) {
        return {
          videoId,
          isValid: false,
          embeddable: false,
          status: "bad_request",
          message: "YouTube oEmbed rejected video ID format.",
          verifiedAt
        };
      }
    }

    return {
      videoId,
      isValid: false,
      embeddable: false,
      status: "verification_network_error",
      message: "Failed to connect to YouTube verification endpoint: " + error.message,
      verifiedAt
    };
  }
};

/**
 * Batch verifies a list of YouTube video IDs with rate limiting and concurrency bounds.
 * 
 * @param {string[]} videoIds 
 * @param {number} concurrency 
 * @returns {Promise<Map<string, Object>>}
 */
export const batchVerifyYouTubeVideos = async (videoIds, concurrency = 4) => {
  const results = new Map();
  const queue = [...new Set(videoIds.filter(Boolean))];

  for (let i = 0; i < queue.length; i += concurrency) {
    const batch = queue.slice(i, i + concurrency);
    const batchPromises = batch.map(id => verifyYouTubeVideo(id));
    const batchResults = await Promise.all(batchPromises);

    batchResults.forEach(res => {
      results.set(res.videoId, res);
    });

    if (i + concurrency < queue.length) {
      // Modest delay between batches to respect public API rate limits
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  }

  return results;
};
