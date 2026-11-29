import axios from 'axios';
import { BaseAdapter } from './BaseAdapter.js';
import { formatDuration } from '../../utils/formatters.js';

/**
 * Free Music Archive (FMA) Adapter.
 * Fails closed in unconfigured state until authorized FMA_API_KEY is supplied.
 */
export class FreeMusicArchiveAdapter extends BaseAdapter {
  constructor() {
    super('free_music_archive');
  }

  /**
   * Health probe: checks if FMA_API_KEY is configured and operational.
   */
  async checkHealth() {
    const apiKey = process.env.FMA_API_KEY;
    if (!apiKey) {
      return {
        status: 'unconfigured',
        configured: false,
        message: 'Free Music Archive API is unconfigured. Requires valid FMA_API_KEY registered at freemusicarchive.org/api.',
      };
    }

    try {
      const url = `https://freemusicarchive.org/api/get/curators.json?api_key=${apiKey}&limit=1`;
      const res = await axios.get(url, { timeout: 8000 });
      if (res.status === 200) {
        return {
          status: 'active',
          configured: true,
          message: 'Free Music Archive API is online and responding',
        };
      }
      return {
        status: 'failed',
        configured: true,
        message: `FMA API returned unexpected HTTP status: ${res.status}`,
      };
    } catch (err) {
      return {
        status: 'failed',
        configured: true,
        message: `FMA API connection failed: ${err.message}`,
      };
    }
  }

  /**
   * Query tracks: strictly blocked if unconfigured.
   */
  async searchTracks({
    genre = '',
    language = 'all',
    page = 1,
    limit = 10,
    signal = null,
  } = {}) {
    const apiKey = process.env.FMA_API_KEY;
    if (!apiKey) {
      throw new Error(
        'Free Music Archive API is unconfigured. Provide FMA_API_KEY in environment before executing queries.'
      );
    }

    const boundedLimit = Math.min(Math.max(1, limit), 50);
    const boundedPage = Math.max(1, page);

    const url = `https://freemusicarchive.org/api/get/tracks.json?api_key=${apiKey}&limit=${boundedLimit}&page=${boundedPage}`;
    return await this.withRetry(
      async () => {
        const res = await axios.get(url, { timeout: 12000, signal });
        const dataset = res.data?.dataset || [];
        return {
          items: dataset,
          total: res.data?.total ? parseInt(res.data.total, 10) : dataset.length,
          page: boundedPage,
          limit: boundedLimit,
        };
      },
      { maxRetries: 3, baseDelay: 800, signal }
    );
  }

  /**
   * Parse license information from FMA track metadata.
   */
  parseLicense(rawLicense) {
    if (!rawLicense || typeof rawLicense !== 'string') {
      return {
        licenceName: 'Unconfirmed License / Under Review',
        licenceUrl: '',
        isVerifiable: false,
        notes: 'Missing license deed URL on FMA metadata.',
      };
    }

    const clean = rawLicense.toLowerCase().trim();
    if (clean.includes('by-nc-nd')) {
      return { licenceName: 'Creative Commons Attribution-NonCommercial-NoDerivs (CC BY-NC-ND)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by-nc-sa')) {
      return { licenceName: 'Creative Commons Attribution-NonCommercial-ShareAlike (CC BY-NC-SA)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by-nc')) {
      return { licenceName: 'Creative Commons Attribution-NonCommercial (CC BY-NC)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by-nd')) {
      return { licenceName: 'Creative Commons Attribution-NoDerivs (CC BY-ND)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by-sa')) {
      return { licenceName: 'Creative Commons Attribution-ShareAlike (CC BY-SA)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('/by/')) {
      return { licenceName: 'Creative Commons Attribution (CC BY)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('publicdomain') || clean.includes('cc0')) {
      return { licenceName: 'Creative Commons Zero (CC0) / Public Domain', licenceUrl: rawLicense, isVerifiable: true };
    }

    return {
      licenceName: 'Unconfirmed License / Under Review',
      licenceUrl: rawLicense,
      isVerifiable: false,
      notes: 'Unrecognized FMA license format.',
    };
  }

  /**
   * Normalize raw FMA track to canonical VASUFY track metadata.
   */
  normalizeMetadata(rawItem, { requestedGenre = 'Eclectic', requestedLanguage = null } = {}) {
    const trackId = String(rawItem.track_id || '').trim();
    const title = String(rawItem.track_title || 'Untitled FMA Track').trim();
    const artist = String(rawItem.artist_name || 'FMA Artist').trim();
    const albumTitle = rawItem.album_title ? String(rawItem.album_title).trim() : 'Single';
    const audioUrl = String(rawItem.track_url || '').trim();
    const sourceUrl = rawItem.track_url || `https://freemusicarchive.org/music/${trackId}`;
    const coverImage = rawItem.track_image_file || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80';
    const durationSec = Math.round(Number(rawItem.track_duration)) || 180;

    let releaseDate = null;
    if (rawItem.track_date_created) {
      const parsed = new Date(rawItem.track_date_created);
      if (!isNaN(parsed.getTime())) releaseDate = parsed;
    }

    const licenseInfo = this.parseLicense(rawItem.license_url || rawItem.license_title);
    const attribution = `Audio item "${title}" by ${artist} sourced from Free Music Archive under ${licenseInfo.licenceName}`;

    return {
      title,
      artist,
      albumTitle,
      releaseDate,
      duration: durationSec,
      durationFormatted: formatDuration(durationSec),
      audioUrl,
      streamUrl: audioUrl,
      sourceUrl,
      coverImage,
      genre: String(rawItem.track_genre_title || requestedGenre).charAt(0).toUpperCase() + String(rawItem.track_genre_title || requestedGenre).slice(1),
      language: requestedLanguage && requestedLanguage !== 'all' ? requestedLanguage : 'Unknown',
      source: 'free_music_archive',
      sourceId: trackId,
      sourceTrackId: trackId,
      license: licenseInfo.licenceName,
      licenceName: licenseInfo.licenceName,
      licenceUrl: licenseInfo.licenceUrl,
      attribution,
      downloadPermission: false,
      verificationStatus: 'pending',
      playbackPermitted: false,
      permittedStreamingMethod: 'unconfirmed',
      licensingNotes: licenseInfo.notes || 'Ingested from Free Music Archive. Awaiting manual rights verification.',
      tags: [rawItem.track_genre_title].filter(Boolean).map(t => String(t).toLowerCase().trim()),
      isOriginal: false,
      realPlays: 0,
      demoPlays: 0,
      plays: 0,
      likesCount: 0,
    };
  }
}
