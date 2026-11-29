import axios from 'axios';
import { BaseAdapter } from './BaseAdapter.js';
import { formatDuration } from '../../utils/formatters.js';

const KNOWN_LANGUAGES = [
  'hindi', 'english', 'punjabi', 'bhojpuri', 'haryanvi',
  'tamil', 'telugu', 'malayalam', 'kannada', 'marathi',
  'bengali', 'gujarati', 'assamese', 'urdu', 'korean',
  'japanese', 'spanish', 'arabic', 'french', 'german', 'italian'
];

const ISO_LANG_MAP = {
  hin: 'Hindi',
  pan: 'Punjabi',
  bho: 'Bhojpuri',
  tam: 'Tamil',
  tel: 'Telugu',
  mal: 'Malayalam',
  kan: 'Kannada',
  mar: 'Marathi',
  ben: 'Bengali',
  guj: 'Gujarati',
  asm: 'Assamese',
  urd: 'Urdu',
  kor: 'Korean',
  jpn: 'Japanese',
  spa: 'Spanish',
  eng: 'English',
  fra: 'French',
  deu: 'German',
  ger: 'German',
  ita: 'Italian',
  ara: 'Arabic',
};

/**
 * Internet Archive Public Metadata Adapter.
 * Queries Archive.org metadata API for open audio items with individual license tags.
 */
export class ArchiveOrgAdapter extends BaseAdapter {
  constructor() {
    super('archive_org');
  }

  /**
   * Health probe: checks if Archive.org advanced search endpoint is responding.
   */
  async checkHealth() {
    try {
      const pingUrl =
        'https://archive.org/advancedsearch.php?q=mediatype:audio&rows=1&output=json';
      const response = await axios.get(pingUrl, { timeout: 8000 });

      if (response.data && response.data.response) {
        return {
          status: 'active',
          configured: true,
          message: 'Internet Archive Metadata API is online and responding',
        };
      }

      return {
        status: 'failed',
        configured: true,
        message: 'Archive.org returned unexpected response structure',
      };
    } catch (error) {
      return {
        status: 'failed',
        configured: true,
        message: `Archive.org API connection failed: ${error.message}`,
      };
    }
  }

  /**
   * Query tracks from Archive.org with bounded pagination, genre, and multilingual filters.
   */
  async searchTracks({
    query = '',
    genre = '',
    language = 'all',
    page = 1,
    limit = 10,
    signal = null,
  } = {}) {
    // Bound limit strictly between 1 and 25 per request to prevent timeouts
    const boundedLimit = Math.min(Math.max(1, limit), 25);
    const boundedPage = Math.max(1, page);

    let q = 'mediatype:audio AND collection:(audio_music OR netlabels OR 78rpm OR etree)';
    if (genre && genre !== 'all' && genre !== 'All') {
      q += ` AND (subject:${genre} OR genre:${genre})`;
    }
    if (language && language !== 'all' && language !== 'All') {
      const cleanL = language.toLowerCase().trim();
      const isoCode = Object.keys(ISO_LANG_MAP).find(k => ISO_LANG_MAP[k].toLowerCase() === cleanL);
      if (isoCode) {
        q += ` AND (language:${cleanL} OR language:${isoCode} OR subject:${cleanL})`;
      } else {
        q += ` AND (language:${cleanL} OR subject:${cleanL})`;
      }
    }
    if (query && query.trim() !== '') {
      q += ` AND (${query.trim()})`;
    }

    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      q
    )}&fl[]=identifier,title,creator,album,date,year,licenseurl,publicdate,downloads,language&sort[]=downloads+desc&rows=${boundedLimit}&page=${boundedPage}&output=json`;

    return await this.withRetry(
      async () => {
        const res = await axios.get(searchUrl, { timeout: 25000, signal });
        const docs = res.data?.response?.docs || [];
        const total = res.data?.response?.numFound || 0;

        return {
          items: docs,
          total,
          page: boundedPage,
          limit: boundedLimit,
        };
      },
      { maxRetries: 3, baseDelay: 800, signal }
    );
  }

  /**
   * Parse license from Archive.org licenseurl metadata field.
   * Do not assume that every Archive.org audio file is licensed for redistribution.
   * Generic collection descriptions are not sufficient licensing evidence.
   */
  parseLicense(rawLicense) {
    if (!rawLicense || typeof rawLicense !== 'string') {
      return {
        licenceName: 'Unconfirmed License / Under Review',
        licenceUrl: '',
        isVerifiable: false,
        notes:
          'No individual recording license deed URL found on Internet Archive item. Generic collection descriptions are not sufficient proof of redistribution rights.',
      };
    }

    const clean = rawLicense.toLowerCase().trim();

    if (clean.includes('/by-nc-nd/')) {
      return {
        licenceName: 'Creative Commons Attribution-NonCommercial-NoDerivs (CC BY-NC-ND)',
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }
    if (clean.includes('/by-nc-sa/')) {
      return {
        licenceName: 'Creative Commons Attribution-NonCommercial-ShareAlike (CC BY-NC-SA)',
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }
    if (clean.includes('/by-nc/')) {
      return {
        licenceName: 'Creative Commons Attribution-NonCommercial (CC BY-NC)',
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }
    if (clean.includes('/by-nd/')) {
      return {
        licenceName: 'Creative Commons Attribution-NoDerivs (CC BY-ND)',
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }
    if (clean.includes('/by-sa/')) {
      return {
        licenceName: 'Creative Commons Attribution-ShareAlike (CC BY-SA)',
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }
    if (clean.includes('/by/')) {
      return {
        licenceName: 'Creative Commons Attribution (CC BY)',
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }
    if (clean.includes('/publicdomain/zero/') || clean.includes('/cc0/')) {
      return {
        licenceName: 'Creative Commons Zero (CC0) / Public Domain',
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }
    if (clean.includes('publicdomain') || clean.includes('public domain')) {
      return {
        licenceName: 'Public Domain Mark',
        licenceUrl: rawLicense.trim(),
        isVerifiable: true,
      };
    }

    return {
      licenceName: 'Unconfirmed License / Under Review',
      licenceUrl: rawLicense.trim(),
      isVerifiable: false,
      notes:
        'Unconfirmed or non-standard license string. Manual legal audit required prior to any public streaming approval.',
    };
  }

  /**
   * Resolves language reliably from metadata tags or item language.
   * Maps 3-letter ISO 639 codes and full language names.
   * Never fabricates: returns 'Unknown' if unverified.
   */
  resolveLanguage(rawItem, requestedLanguage = null) {
    if (rawItem.language && typeof rawItem.language === 'string') {
      const cleanLang = rawItem.language.toLowerCase().trim();
      if (ISO_LANG_MAP[cleanLang]) {
        return ISO_LANG_MAP[cleanLang];
      }
      for (const lang of KNOWN_LANGUAGES) {
        if (cleanLang.includes(lang)) {
          return lang.charAt(0).toUpperCase() + lang.slice(1);
        }
      }
    }

    if (requestedLanguage && requestedLanguage !== 'all') {
      const targetNorm = requestedLanguage.toLowerCase().trim();
      const desc = String(rawItem.description || '').toLowerCase();
      const subject = String(rawItem.subject || '').toLowerCase();
      if (desc.includes(targetNorm) || subject.includes(targetNorm)) {
        return requestedLanguage.charAt(0).toUpperCase() + requestedLanguage.slice(1);
      }
    }

    return 'Unknown';
  }

  /**
   * Resolves the actual playable audio file and streaming URL from the Archive.org metadata API.
   * Does NOT assume synthetic _vbr.mp3 templates.
   */
  async resolveAudioFile(identifier, preferredTitle = '', signal = null) {
    if (!identifier) return null;
    try {
      const res = await axios.get(`https://archive.org/metadata/${identifier}`, {
        timeout: 10000,
        signal,
        headers: { 'User-Agent': 'VASUFY-Music-Platform/1.0' },
      });
      const files = res.data?.files;
      if (!Array.isArray(files) || files.length === 0) return null;

      const nonAudio = ['.zip', '.tar', '.gz', '.xml', '.sqlite', '.torrent', '.txt', '.pdf', '.jpg', '.png'];
      const audioFiles = files.filter(f => {
        const n = (f.name || '').toLowerCase();
        const fmt = (f.format || '').toLowerCase();
        if (nonAudio.some(ext => n.endsWith(ext))) return false;
        return n.endsWith('.mp3') || n.endsWith('.ogg') || n.endsWith('.flac') || n.endsWith('.m4a') || fmt.includes('mp3') || fmt.includes('audio');
      });

      if (audioFiles.length === 0) return null;

      audioFiles.sort((a, b) => {
        let scoreA = 0;
        let scoreB = 0;
        const nameA = (a.name || '').toLowerCase();
        const nameB = (b.name || '').toLowerCase();
        if (nameA.endsWith('.mp3')) scoreA += 1000;
        if (nameB.endsWith('.mp3')) scoreB += 1000;
        if (nameA.includes('_64kb')) scoreA -= 200;
        if (nameB.includes('_64kb')) scoreB -= 200;
        const trA = String(a.track || '');
        const trB = String(b.track || '');
        if (trA === '1' || trA === '01') scoreA += 100;
        if (trB === '1' || trB === '01') scoreB += 100;
        return scoreB - scoreA;
      });

      const best = audioFiles[0];
      const encodedPath = best.name.split('/').map(encodeURIComponent).join('/');
      return {
        streamUrl: `https://archive.org/download/${identifier}/${encodedPath}`,
        filename: best.name,
        format: best.format,
        duration: Math.round(parseFloat(best.length) || 0),
        size: best.size,
      };
    } catch {
      return null;
    }
  }

  /**
   * Normalize raw Internet Archive item to canonical VASUFY track metadata.
   */
  normalizeMetadata(rawItem, { requestedGenre = 'Archive', requestedLanguage = null } = {}) {
    const identifier = String(rawItem.identifier || '').trim();
    const title = String(rawItem.title || identifier || 'Untitled Archive Track').trim();
    const artist = String(rawItem.creator || 'Archive Contributor').trim();
    const albumTitle = rawItem.album ? String(rawItem.album).trim() : 'Archive Recording';

    const sourceUrl = identifier ? `https://archive.org/details/${identifier}` : '';
    const audioUrl = rawItem.audioUrl || rawItem.streamUrl || '';
    const coverImage =
      rawItem.coverImage ||
      (identifier
        ? `https://archive.org/services/img/${identifier}`
        : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80');

    const durationSec = Math.round(Number(rawItem.duration)) || 180;

    // Release date: preserve null if unknown (NEVER fabricate Date.now()!)
    let releaseDate = null;
    if (rawItem.date) {
      const parsed = new Date(rawItem.date);
      if (!isNaN(parsed.getTime())) {
        releaseDate = parsed;
      }
    } else if (rawItem.year) {
      const y = parseInt(rawItem.year, 10);
      if (!isNaN(y) && y > 1800 && y < 2100) {
        releaseDate = new Date(y, 0, 1);
      }
    }

    const licenseInfo = this.parseLicense(rawItem.licenseurl);
    const language = this.resolveLanguage(rawItem, requestedLanguage);
    const genre =
      rawItem.genre || rawItem.subject || requestedGenre || 'Soundtrack';

    const attribution = `Audio item "${title}" by ${artist} preserved on Internet Archive (${sourceUrl})`;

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
      genre: String(genre).charAt(0).toUpperCase() + String(genre).slice(1),
      language,
      source: 'archive_org',
      sourceId: identifier,
      sourceTrackId: identifier,
      license: licenseInfo.licenceName,
      licenceName: licenseInfo.licenceName,
      licenceUrl: licenseInfo.licenceUrl,
      attribution,
      downloadPermission: false, // Invariant: do NOT assume download or redistribution permission
      verificationStatus: 'pending', // Strict invariant: default to pending
      playbackPermitted: false,
      permittedStreamingMethod: 'unconfirmed',
      licensingNotes:
        licenseInfo.notes ||
        'Ingested from Internet Archive. Subject to individual recording rights verification.',
      tags: [genre, language].filter(Boolean).map((t) => String(t).toLowerCase().trim()),
      isOriginal: false,
      realPlays: 0,
      demoPlays: 0,
      plays: 0,
      likesCount: 0,
    };
  }
}
