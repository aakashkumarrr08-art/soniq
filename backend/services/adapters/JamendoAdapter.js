import axios from 'axios';
import { BaseAdapter } from './BaseAdapter.js';
import { formatDuration } from '../../utils/formatters.js';

const KNOWN_LANGUAGES = [
  'hindi', 'english', 'punjabi', 'bhojpuri', 'haryanvi',
  'tamil', 'telugu', 'malayalam', 'kannada', 'marathi',
  'bengali', 'gujarati', 'assamese', 'urdu', 'korean',
  'japanese', 'spanish', 'arabic', 'french', 'german', 'italian'
];

export class JamendoAdapter extends BaseAdapter {
  constructor() {
    super('jamendo');
  }

  /**
   * Probes Jamendo API health without exposing secrets.
   */
  async checkHealth() {
    const clientId = process.env.JAMENDO_CLIENT_ID;
    if (!clientId || clientId.trim() === '') {
      return {
        status: 'unconfigured',
        configured: false,
        message: 'JAMENDO_CLIENT_ID is not configured in backend/.env',
      };
    }

    try {
      const probeUrl = `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}&format=json&limit=1`;
      const response = await axios.get(probeUrl, { timeout: 6000 });

      if (response.data?.headers?.status === 'failed') {
        const code = response.data.headers.code;
        const errorMsg = response.data.headers.error_message || 'Unknown Jamendo API error';

        if (code === 11) {
          return {
            status: 'suspended',
            configured: true,
            code: 11,
            message:
              'Jamendo API key is suspended by Jamendo (Code 11). Please register a fresh developer key at developer.jamendo.com.',
          };
        }

        return {
          status: 'failed',
          configured: true,
          code,
          message: errorMsg,
        };
      }

      return {
        status: 'active',
        configured: true,
        message: 'Jamendo API is online and responding',
      };
    } catch (error) {
      return {
        status: 'failed',
        configured: true,
        message: `Jamendo API connection failed: ${error.message}`,
      };
    }
  }

  /**
   * Query tracks from Jamendo API with bounded pagination.
   */
  async searchTracks({
    genre = 'electronic',
    language = 'all',
    page = 1,
    limit = 10,
    offset = 0,
    signal = null,
  } = {}) {
    const clientId = process.env.JAMENDO_CLIENT_ID;
    if (!clientId) {
      throw new Error('JAMENDO_CLIENT_ID is required for track queries');
    }

    const boundedLimit = Math.min(Math.max(1, limit), 50);
    const computedOffset = offset > 0 ? offset : (Math.max(1, page) - 1) * boundedLimit;

    let tagQuery = (genre || 'electronic').toLowerCase();
    if (language && language !== 'all') {
      tagQuery += `+${language.toLowerCase()}`;
    }

    const url = `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}&format=json&limit=${boundedLimit}&offset=${computedOffset}&tags=${encodeURIComponent(
      tagQuery
    )}&include=musicinfo+licenses&audioformat=mp32`;

    return await this.withRetry(
      async () => {
        const res = await axios.get(url, { timeout: 8000, signal });
        const results = res.data?.results || [];
        return {
          items: results,
          total: res.data?.headers?.results_count || results.length,
          offset: computedOffset,
          limit: boundedLimit,
        };
      },
      { maxRetries: 3, baseDelay: 600, signal }
    );
  }

  /**
   * Parse license from Jamendo license_ccurl.
   */
  parseLicense(rawLicense) {
    if (!rawLicense || typeof rawLicense !== 'string') {
      return {
        licenceName: 'Unconfirmed License / Under Review',
        licenceUrl: '',
        isVerifiable: false,
        notes: 'Missing license deed URL on Jamendo track metadata.',
      };
    }

    const clean = rawLicense.toLowerCase().trim();
    let licenceName = null;

    if (clean.includes('/by-nc-nd/')) {
      licenceName = 'Creative Commons Attribution-NonCommercial-NoDerivs (CC BY-NC-ND)';
    } else if (clean.includes('/by-nc-sa/')) {
      licenceName = 'Creative Commons Attribution-NonCommercial-ShareAlike (CC BY-NC-SA)';
    } else if (clean.includes('/by-nc/')) {
      licenceName = 'Creative Commons Attribution-NonCommercial (CC BY-NC)';
    } else if (clean.includes('/by-nd/')) {
      licenceName = 'Creative Commons Attribution-NoDerivs (CC BY-ND)';
    } else if (clean.includes('/by-sa/')) {
      licenceName = 'Creative Commons Attribution-ShareAlike (CC BY-SA)';
    } else if (clean.includes('/by/')) {
      licenceName = 'Creative Commons Attribution (CC BY)';
    } else if (clean.includes('/publicdomain/zero/') || clean.includes('/cc0/')) {
      licenceName = 'Creative Commons Zero (CC0)';
    } else if (clean.includes('creativecommons.org')) {
      licenceName = 'Creative Commons Licensed';
    }

    if (licenceName) {
      return {
        licenceName,
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }

    return {
      licenceName: 'Unconfirmed License / Under Review',
      licenceUrl: rawLicense.trim(),
      isVerifiable: false,
      notes: 'Unrecognized license deed format.',
    };
  }

  /**
   * Resolves language reliably from Jamendo musicinfo tags.
   */
  resolveLanguage(rawItem, targetLanguage = null) {
    const allTags = [];
    if (rawItem.musicinfo?.tags?.genres) allTags.push(...rawItem.musicinfo.tags.genres);
    if (rawItem.musicinfo?.tags?.vartags) allTags.push(...rawItem.musicinfo.tags.vartags);
    if (rawItem.musicinfo?.tags?.instruments) allTags.push(...rawItem.musicinfo.tags.instruments);
    if (Array.isArray(rawItem.tags)) allTags.push(...rawItem.tags);

    const normalizedTags = allTags.map((t) => String(t).toLowerCase().trim());

    if (targetLanguage && targetLanguage !== 'all') {
      const targetNorm = targetLanguage.toLowerCase().trim();
      if (normalizedTags.includes(targetNorm)) {
        return targetLanguage.charAt(0).toUpperCase() + targetLanguage.slice(1);
      }
    }

    for (const lang of KNOWN_LANGUAGES) {
      if (normalizedTags.includes(lang)) {
        return lang.charAt(0).toUpperCase() + lang.slice(1);
      }
    }

    return 'Unknown';
  }

  /**
   * Normalize raw Jamendo track to canonical VASUFY track metadata.
   */
  normalizeMetadata(rawItem, { requestedGenre = 'Electronic', requestedLanguage = null } = {}) {
    const trackId = String(rawItem.id || '').trim();
    const title = String(rawItem.name || '').trim();
    const artist = String(rawItem.artist_name || '').trim();
    const audioUrl = String(rawItem.audio || '').trim();
    const licenseUrl = String(rawItem.license_ccurl || '').trim();

    const licenseInfo = this.parseLicense(licenseUrl);
    const downloadPermission =
      rawItem.audiodownload_allowed === true || rawItem.audiodownload_allowed === 'true';

    const durationSec = Math.round(Number(rawItem.duration)) || 180;
    const coverImage =
      rawItem.image ||
      rawItem.album_image ||
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80';
    const albumTitle = rawItem.album_name ? String(rawItem.album_name).trim() : 'Single';
    const sourceUrl = rawItem.shareurl || (trackId ? `https://www.jamendo.com/track/${trackId}` : '');
    const attribution = `Music by ${artist} from Jamendo under ${licenseInfo.licenceName}`;

    const tags = [];
    if (rawItem.musicinfo?.tags?.genres) tags.push(...rawItem.musicinfo.tags.genres);
    if (rawItem.musicinfo?.tags?.vartags) tags.push(...rawItem.musicinfo.tags.vartags);

    const language = this.resolveLanguage(rawItem, requestedLanguage);
    const genre =
      (rawItem.musicinfo?.tags?.genres?.[0] || requestedGenre || 'Electronic')
        .charAt(0)
        .toUpperCase() + (rawItem.musicinfo?.tags?.genres?.[0] || requestedGenre || 'Electronic').slice(1);

    // Release date: preserve null if unknown per invariant
    let releaseDate = null;
    if (rawItem.releasedate) {
      const parsed = new Date(rawItem.releasedate);
      if (!isNaN(parsed.getTime())) {
        releaseDate = parsed;
      }
    }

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
      genre,
      language,
      source: 'jamendo',
      sourceId: trackId,
      sourceTrackId: trackId,
      license: licenseInfo.licenceName,
      licenceName: licenseInfo.licenceName,
      licenceUrl: licenseInfo.licenceUrl,
      attribution,
      downloadPermission,
      verificationStatus: 'pending', // Strict invariant: default to pending
      playbackPermitted: false,
      permittedStreamingMethod: 'unconfirmed',
      licensingNotes: 'Ingested from Jamendo. Pending manual license verification and deed review.',
      tags: tags.map((t) => String(t).toLowerCase().trim()),
      isOriginal: false,
      realPlays: 0,
      demoPlays: 0,
      plays: 0,
      likesCount: 0,
    };
  }
}
