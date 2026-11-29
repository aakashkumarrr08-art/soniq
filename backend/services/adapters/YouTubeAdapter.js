import { BaseAdapter } from './BaseAdapter.js';
import { verifyYouTubeVideo } from '../youtubeVerificationService.js';
import { CANONICAL_OFFICIAL_YOUTUBE_TRACKS } from '../unifiedSearchService.js';
import { formatDuration } from '../../utils/formatters.js';

/**
 * YouTube Official Music Adapter
 * Provides access to verified official YouTube music tracks with verified embedding permissions.
 */
export class YouTubeAdapter extends BaseAdapter {
  constructor() {
    super('youtube');
  }

  /**
   * Probes YouTube verification service health using a known canonical video.
   */
  async checkHealth() {
    try {
      const probeResult = await verifyYouTubeVideo('Umqb9KENgmk');
      if (probeResult.isValid && probeResult.embeddable) {
        return {
          status: 'active',
          configured: true,
          message: 'Official YouTube Embed Verification service is online and operational.',
        };
      }
      return {
        status: 'failed',
        configured: true,
        message: `YouTube verification check returned status: ${probeResult.status}`,
      };
    } catch (error) {
      return {
        status: 'failed',
        configured: true,
        message: `YouTube health probe failed: ${error.message}`,
      };
    }
  }

  /**
   * Search or list verified official YouTube tracks.
   */
  async searchTracks({
    query = '',
    genre = '',
    language = 'all',
    page = 1,
    limit = 20,
  } = {}) {
    let matched = [...CANONICAL_OFFICIAL_YOUTUBE_TRACKS];

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      matched = matched.filter(
        (t) =>
          (t.title && t.title.toLowerCase().includes(q)) ||
          (t.artist && t.artist.toLowerCase().includes(q)) ||
          (t.albumTitle && t.albumTitle.toLowerCase().includes(q))
      );
    }

    if (genre && genre !== 'All' && genre !== 'all') {
      const g = genre.toLowerCase().trim();
      matched = matched.filter((t) => t.genre && t.genre.toLowerCase() === g);
    }

    if (language && language !== 'All' && language !== 'all') {
      const l = language.toLowerCase().trim();
      matched = matched.filter((t) => t.language && t.language.toLowerCase() === l);
    }

    const boundedLimit = Math.max(1, limit);
    const offset = (Math.max(1, page) - 1) * boundedLimit;
    const items = matched.slice(offset, offset + boundedLimit);

    return {
      items,
      total: matched.length,
      page,
      limit: boundedLimit,
    };
  }

  /**
   * Normalize official YouTube track metadata into canonical VASUFY track schema.
   */
  normalizeMetadata(rawItem) {
    const videoId = String(rawItem.videoId || rawItem.id || '').trim();
    const title = String(rawItem.title || 'Official Music Video').trim();
    const artist = String(rawItem.artist || rawItem.channel || 'Official Artist').trim();
    const duration = Math.max(1, Math.round(Number(rawItem.duration) || 180));
    const genre = rawItem.genre || 'Bollywood';
    const language = rawItem.language || 'Hindi';
    const coverImage =
      rawItem.coverImage ||
      rawItem.thumbnailUrl ||
      `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    const albumTitle = rawItem.albumTitle || 'Official Single';

    return {
      id: `yt_${videoId}`,
      _id: `yt_${videoId}`,
      sourceTrackId: videoId,
      sourceId: videoId,
      source: 'youtube_official',
      provider: 'youtube',
      sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
      title,
      artist,
      albumTitle,
      duration,
      durationFormatted: rawItem.durationFormatted || formatDuration(duration),
      genre,
      language,
      coverImage,
      audioUrl: '', // Explicit empty string for YouTube embed per Song schema invariant
      streamUrl: '',
      permittedStreamingMethod: 'official_youtube_embed',
      playbackMethod: 'official_youtube_embed',
      youtubeVideoId: videoId,
      youtubeChannel: rawItem.channel || rawItem.channelTitle || '',
      officialLabel: rawItem.label || rawItem.officialLabel || '',
      embeddable: true,
      licence: 'YouTube IFrame Embed License',
      licenceName: 'YouTube IFrame Embed License',
      licenceUrl: 'https://www.youtube.com/t/terms',
      verificationStatus: 'verified',
      playbackPermitted: true,
      isPlayable: true,
      attribution: `Official release "${title}" by ${artist} streamed via YouTube Embed Player`,
      tags: rawItem.tags || [genre.toLowerCase(), language.toLowerCase()],
      isOriginal: false,
      plays: 0,
      realPlays: 0,
      demoPlays: 0,
      likesCount: 0,
    };
  }
}
