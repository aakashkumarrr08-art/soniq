import { BaseAdapter } from './BaseAdapter.js';
import { formatDuration } from '../../utils/formatters.js';

/**
 * Direct Artist Upload Adapter.
 * Handles creator direct master uploads where artist explicitly warrants rights ownership.
 */
export class DirectArtistUploadAdapter extends BaseAdapter {
  constructor() {
    super('direct_upload');
  }

  /**
   * Health probe: Direct upload ingestion queue is operational by default.
   */
  async checkHealth() {
    return {
      status: 'active',
      configured: true,
      message: 'Direct Artist Upload channel is active for creator submissions',
    };
  }

  /**
   * Query tracks from direct upload queue.
   */
  async searchTracks({
    genre = '',
    language = 'all',
    page = 1,
    limit = 10,
    signal = null,
  } = {}) {
    // In Stage 5 Phase 1, returns empty dataset unless staging items are injected
    return {
      items: [],
      total: 0,
      page,
      limit,
    };
  }

  /**
   * Parse license from creator submission form.
   */
  parseLicense(rawLicense) {
    if (!rawLicense || typeof rawLicense !== 'string') {
      return {
        licenceName: 'Creator Authorized / VASUFY Original',
        licenceUrl: '',
        isVerifiable: true,
        notes: 'Direct creator submission with affirmative non-commercial broadcast license.',
      };
    }

    const clean = rawLicense.toLowerCase().trim();
    if (clean.includes('by-nc-nd')) {
      return { licenceName: 'Creative Commons Attribution-NonCommercial-NoDerivs (CC BY-NC-ND)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by-nc-sa')) {
      return { licenceName: 'Creative Commons Attribution-NonCommercial-ShareAlike (CC BY-NC-SA)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by-sa')) {
      return { licenceName: 'Creative Commons Attribution-ShareAlike (CC BY-SA)', licenceUrl: rawLicense, isVerifiable: true };
    }
    if (clean.includes('by')) {
      return { licenceName: 'Creative Commons Attribution (CC BY)', licenceUrl: rawLicense, isVerifiable: true };
    }

    return {
      licenceName: rawLicense.trim(),
      licenceUrl: '',
      isVerifiable: true,
      notes: 'Direct creator affirmative grant.',
    };
  }

  /**
   * Process creator direct submission: requires affirmative rights warranty.
   */
  async processUploadSubmission(submission = {}) {
    if (!submission.affirmativeRightsWarranted) {
      throw new Error(
        'Affirmative rights ownership declaration is mandatory for direct artist uploads. Submitter must warrant full ownership of master sound recording and underlying composition.'
      );
    }
    return this.normalizeMetadata(submission);
  }

  /**
   * Normalize creator direct submission.
   */
  normalizeMetadata(rawItem, { requestedGenre = 'Indie', requestedLanguage = null } = {}) {
    const trackId = String(rawItem.id || rawItem._id || `upload_${Date.now()}`).trim();
    const title = String(rawItem.title || 'Untitled Upload').trim();
    const artist = String(rawItem.artist || 'Independent Artist').trim();
    const albumTitle = rawItem.albumTitle ? String(rawItem.albumTitle).trim() : 'Single';
    const audioUrl = String(rawItem.audioUrl || '').trim();
    const sourceUrl = rawItem.sourceUrl || '';
    const coverImage = rawItem.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80';
    const durationSec = Math.round(Number(rawItem.duration)) || 180;

    const licenseInfo = this.parseLicense(rawItem.licenceName || rawItem.license);
    const attribution = `Music by ${artist} distributed under ${licenseInfo.licenceName}`;

    return {
      title,
      artist,
      albumTitle,
      releaseDate: rawItem.releaseDate instanceof Date ? rawItem.releaseDate : null,
      duration: durationSec,
      durationFormatted: formatDuration(durationSec),
      audioUrl,
      streamUrl: audioUrl,
      sourceUrl,
      coverImage,
      genre: String(rawItem.genre || requestedGenre).charAt(0).toUpperCase() + String(rawItem.genre || requestedGenre).slice(1),
      language: rawItem.language || (requestedLanguage && requestedLanguage !== 'all' ? requestedLanguage : 'Unknown'),
      source: 'direct_upload',
      sourceId: trackId,
      sourceTrackId: trackId,
      license: licenseInfo.licenceName,
      licenceName: licenseInfo.licenceName,
      licenceUrl: licenseInfo.licenceUrl,
      attribution,
      downloadPermission: false,
      verificationStatus: 'pending', // Strict invariant: pending
      playbackPermitted: false,
      permittedStreamingMethod: 'unconfirmed',
      licensingNotes: 'Direct artist upload. Pending review of creator ownership warranty.',
      tags: [rawItem.genre, rawItem.language].filter(Boolean).map(t => String(t).toLowerCase().trim()),
      isOriginal: true,
      realPlays: 0,
      demoPlays: 0,
      plays: 0,
      likesCount: 0,
    };
  }
}
