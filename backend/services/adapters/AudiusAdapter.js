import axios from 'axios';
import { BaseAdapter } from './BaseAdapter.js';
import { formatDuration } from '../../utils/formatters.js';

/**
 * Audius Decentralized Music Protocol Adapter.
 * Provides access to over 1,000,000 full-length tracks with direct 320kbps MP3 streaming.
 * ₹0 budget, open REST API, CORS-enabled for web applications.
 */
export class AudiusAdapter extends BaseAdapter {
  constructor() {
    super('audius');
    this.appName = 'VASUFY';
    this.apiHost = 'https://api.audius.co';
  }

  /**
   * Probes Audius API health.
   */
  async checkHealth() {
    try {
      const probeUrl = `${this.apiHost}/v1/tracks/trending?app_name=${this.appName}&limit=1`;
      const response = await axios.get(probeUrl, { timeout: 7000 });

      if (response.status === 200 && Array.isArray(response.data?.data)) {
        return {
          status: 'active',
          configured: true,
          message: 'Audius Decentralized Streaming Protocol API is online and operational.',
        };
      }

      return {
        status: 'failed',
        configured: true,
        message: `Audius API returned unexpected HTTP status: ${response.status}`,
      };
    } catch (error) {
      return {
        status: 'failed',
        configured: true,
        message: `Audius API health check failed: ${error.message}`,
      };
    }
  }

  /**
   * Query tracks from Audius by search query, genre, or trending.
   * @param {Object} options { query, genre, page, limit, signal }
   */
  async searchTracks({
    query = '',
    genre = '',
    page = 1,
    limit = 10,
    signal = null,
  } = {}) {
    const boundedLimit = Math.min(Math.max(1, limit), 50);
    const offset = (Math.max(1, page) - 1) * boundedLimit;

    let url;
    if (query && query.trim().length > 0) {
      url = `${this.apiHost}/v1/tracks/search?query=${encodeURIComponent(
        query.trim()
      )}&app_name=${this.appName}&limit=${boundedLimit}&offset=${offset}`;
    } else if (genre && genre !== 'All' && genre !== 'all') {
      url = `${this.apiHost}/v1/tracks/trending?genre=${encodeURIComponent(
        genre.trim()
      )}&app_name=${this.appName}&limit=${boundedLimit}&offset=${offset}`;
    } else {
      url = `${this.apiHost}/v1/tracks/trending?app_name=${this.appName}&limit=${boundedLimit}&offset=${offset}`;
    }

    return await this.withRetry(
      async () => {
        const res = await axios.get(url, { timeout: 8000, signal });
        const items = res.data?.data || [];
        return {
          items,
          total: items.length,
          page,
          limit: boundedLimit,
        };
      },
      { maxRetries: 3, baseDelay: 500, signal }
    );
  }

  /**
   * Verifies that an Audius track stream is currently reachable and returns audio/mpeg.
   * @param {string} trackId 
   * @returns {Promise<boolean>}
   */
  async verifyStreamReachable(trackId) {
    if (!trackId) return false;
    try {
      const streamUrl = `${this.apiHost}/v1/tracks/${trackId}/stream?app_name=${this.appName}`;
      const res = await axios.head(streamUrl, {
        timeout: 5000,
        maxRedirects: 5,
        headers: { 'User-Agent': 'VASUFY-Audio-Player/1.0' }
      });
      const ct = (res.headers['content-type'] || '').toLowerCase();
      return (res.status >= 200 && res.status < 400) && (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream'));
    } catch (e) {
      return false;
    }
  }

  /**
   * Parse license information for Audius tracks.
   */
  parseLicense(rawLicense) {
    return {
      licenceName: rawLicense || 'Audius Open Protocol Stream (Free Listening)',
      licenceUrl: 'https://audius.co/terms',
      isVerifiable: true,
      notes: 'Streamed via decentralized Audius node network with creator authorization.'
    };
  }

  /**
   * Normalize an Audius track into canonical VASUFY track metadata object.
   */
  normalizeMetadata(rawItem) {
    const trackId = String(rawItem.id || '').trim();
    const title = String(rawItem.title || 'Untitled Track').trim();
    const artist = String(rawItem.user?.name || rawItem.user?.handle || 'Unknown Artist').trim();
    const duration = Math.max(1, Math.round(Number(rawItem.duration) || 180));
    const genre = rawItem.genre || 'Electronic';
    const streamUrl = `${this.apiHost}/v1/tracks/${trackId}/stream?app_name=${this.appName}`;

    const artwork = rawItem.artwork;
    const coverImage =
      artwork?.['480x480'] ||
      artwork?.['1000x1000'] ||
      artwork?.['150x150'] ||
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80';

    return {
      id: `audius_${trackId}`,
      _id: `audius_${trackId}`,
      sourceTrackId: trackId,
      source: 'audius',
      provider: 'audius',
      sourceUrl: `https://audius.co/tracks/${trackId}`,
      title,
      artist,
      albumTitle: rawItem.album_name ? String(rawItem.album_name).trim() : 'Audius Release',
      duration,
      durationFormatted: formatDuration(duration),
      genre,
      language: rawItem.language || 'English',
      coverImage,
      audioUrl: streamUrl,
      streamUrl,
      licence: 'Audius Open Protocol (Free Stream)',
      licenceUrl: 'https://audius.co/terms',
      permittedStreamingMethod: 'unconfirmed',
      playbackMethod: 'unconfirmed',
      verificationStatus: 'pending',
      playbackPermitted: false,
      isPlayable: false,
      licensingNotes: 'Ingested from Audius decentralized protocol. Awaiting manual rights verification.',
      plays: rawItem.play_count || 0,
      realPlays: rawItem.play_count || 0,
      demoPlays: 0,
      createdAt: rawItem.created_at || new Date().toISOString()
    };
  }
}
