import axios from 'axios';
import { BaseAdapter } from './BaseAdapter.js';
import { formatDuration } from '../../utils/formatters.js';

/**
 * Musopen Adapter for public domain classical and orchestral recordings.
 * Fails closed in unconfigured state until authorized MUSOPEN_API_KEY is supplied.
 */
export class MusopenAdapter extends BaseAdapter {
  constructor() {
    super('musopen');
  }

  /**
   * Health probe: checks if MUSOPEN_API_KEY is configured.
   */
  async checkHealth() {
    const apiKey = process.env.MUSOPEN_API_KEY;
    if (!apiKey) {
      return {
        status: 'unconfigured',
        configured: false,
        message: 'Musopen API is unconfigured. Requires authorized Musopen developer credentials (MUSOPEN_API_KEY).',
      };
    }

    try {
      const url = `https://musopen.org/api/v1/music/?api_key=${apiKey}&limit=1`;
      const res = await axios.get(url, { timeout: 8000 });
      if (res.status === 200) {
        return {
          status: 'active',
          configured: true,
          message: 'Musopen API is online and responding',
        };
      }
      return {
        status: 'failed',
        configured: true,
        message: `Musopen API returned HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        status: 'failed',
        configured: true,
        message: `Musopen API connection failed: ${err.message}`,
      };
    }
  }

  /**
   * Query tracks: strictly blocked if unconfigured.
   */
  async searchTracks({
    genre = 'Classical',
    language = 'all',
    page = 1,
    limit = 10,
    signal = null,
  } = {}) {
    const apiKey = process.env.MUSOPEN_API_KEY;
    if (!apiKey) {
      throw new Error(
        'Musopen API is unconfigured. Provide MUSOPEN_API_KEY in environment before executing queries.'
      );
    }

    const boundedLimit = Math.min(Math.max(1, limit), 50);
    const boundedPage = Math.max(1, page);

    const url = `https://musopen.org/api/v1/music/?api_key=${apiKey}&limit=${boundedLimit}&page=${boundedPage}`;
    return await this.withRetry(
      async () => {
        const res = await axios.get(url, { timeout: 12000, signal });
        const items = res.data?.results || [];
        return {
          items,
          total: res.data?.count || items.length,
          page: boundedPage,
          limit: boundedLimit,
        };
      },
      { maxRetries: 3, baseDelay: 800, signal }
    );
  }

  /**
   * Parse license information from Musopen metadata.
   */
  parseLicense(rawLicense) {
    if (!rawLicense || typeof rawLicense !== 'string') {
      return {
        licenceName: 'Public Domain Mark',
        licenceUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
        isVerifiable: true,
        notes: 'Musopen historical classical recording.',
      };
    }

    const clean = rawLicense.toLowerCase().trim();
    if (clean.includes('public domain') || clean.includes('cc0')) {
      return { licenceName: 'Public Domain Mark', licenceUrl: 'https://creativecommons.org/publicdomain/mark/1.0/', isVerifiable: true };
    }
    if (clean.includes('by-nc-nd')) {
      return { licenceName: 'Creative Commons Attribution-NonCommercial-NoDerivs (CC BY-NC-ND)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by-sa')) {
      return { licenceName: 'Creative Commons Attribution-ShareAlike (CC BY-SA)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by')) {
      return { licenceName: 'Creative Commons Attribution (CC BY)', licenceUrl: rawLicense, isVerifiable: true };
    }

    return {
      licenceName: 'Public Domain / Creator Authorized',
      licenceUrl: rawLicense,
      isVerifiable: true,
    };
  }

  /**
   * Normalize raw Musopen item to canonical VASUFY track metadata.
   */
  normalizeMetadata(rawItem, { requestedGenre = 'Classical', requestedLanguage = null } = {}) {
    const trackId = String(rawItem.id || '').trim();
    const title = String(rawItem.title || rawItem.name || 'Untitled Classical Piece').trim();
    const artist = String(rawItem.composer?.name || rawItem.performer || 'Musopen Orchestra').trim();
    const albumTitle = rawItem.album?.name ? String(rawItem.album.name).trim() : 'Classical Collection';
    const audioUrl = String(rawItem.file || rawItem.audio_url || '').trim();
    const sourceUrl = rawItem.url || `https://musopen.org/music/${trackId}/`;
    const coverImage = rawItem.image || 'https://images.unsplash.com/photo-1507838153414-b4b713384a76?auto=format&fit=crop&w=600&q=80';
    const durationSec = Math.round(Number(rawItem.length || rawItem.duration)) || 240;

    const licenseInfo = this.parseLicense(rawItem.license);
    const attribution = `Classical recording "${title}" composed by ${artist} preserved via Musopen (${licenseInfo.licenceName})`;

    return {
      title,
      artist,
      albumTitle,
      releaseDate: null,
      duration: durationSec,
      durationFormatted: formatDuration(durationSec),
      audioUrl,
      streamUrl: audioUrl,
      sourceUrl,
      coverImage,
      genre: 'Classical',
      language: requestedLanguage && requestedLanguage !== 'all' ? requestedLanguage : 'Instrumental',
      source: 'musopen',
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
      licensingNotes: 'Ingested from Musopen classical library. Subject to individual sound recording rights verification.',
      tags: ['classical', 'orchestral', 'instrumental'],
      isOriginal: false,
      realPlays: 0,
      demoPlays: 0,
      plays: 0,
      likesCount: 0,
    };
  }
}
