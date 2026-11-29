import { getAdapter, getSupportedProviders } from './adapters/index.js';
import {
  escapeRegex,
  normalizeStringForMatching,
  resolveArtistAndAlbum,
  linkSongToAlbum,
  checkDuplicateTrack,
  ingestSingleTrack,
  ingestFromProvider,
} from './ingestionService.js';

const jamendoAdapter = getAdapter('jamendo');
const archiveOrgAdapter = getAdapter('archive_org');

/**
 * Universal provider health check probe.
 * @param {string} providerName
 */
export async function checkProviderHealth(providerName) {
  const adapter = getAdapter(providerName);
  return await adapter.checkHealth();
}

/**
 * Universal provider sync orchestrator.
 * @param {string} providerName
 * @param {Object} options
 */
export async function syncProviderCatalog(providerName, options = {}) {
  return await ingestFromProvider(providerName, options);
}

/**
 * Health check probes for individual providers.
 */
export async function checkJamendoHealth() {
  return await jamendoAdapter.checkHealth();
}

export async function checkArchiveOrgHealth() {
  return await archiveOrgAdapter.checkHealth();
}

export async function checkFMAHealth() {
  const adapter = getAdapter('free_music_archive');
  return await adapter.checkHealth();
}

export async function checkMusopenHealth() {
  const adapter = getAdapter('musopen');
  return await adapter.checkHealth();
}

export async function checkDirectUploadHealth() {
  const adapter = getAdapter('direct_upload');
  return await adapter.checkHealth();
}

/**
 * Ingest / Sync Jamendo catalogue tracks.
 * Maintained for backwards compatibility.
 */
export async function syncJamendoCatalog(options = {}) {
  return await ingestFromProvider('jamendo', options);
}

/**
 * Ingest / Sync Internet Archive catalogue tracks.
 */
export async function syncArchiveOrgCatalog(options = {}) {
  return await ingestFromProvider('archive_org', options);
}

/**
 * Parse and standardize Creative Commons license from Jamendo license_ccurl.
 * Maintained for backwards compatibility.
 */
export function parseLicenseFromUrl(url) {
  const result = jamendoAdapter.parseLicense(url);
  return result.isVerifiable ? result.licenceName : null;
}

/**
 * Resolve language accurately: never assume language from generic tag.
 * Maintained for backwards compatibility.
 */
export function resolveTrackLanguage(item, targetLanguage = null) {
  return jamendoAdapter.resolveLanguage(item, targetLanguage);
}

export {
  getSupportedProviders,
  escapeRegex,
  normalizeStringForMatching,
  resolveArtistAndAlbum,
  linkSongToAlbum,
  checkDuplicateTrack,
  ingestSingleTrack,
  ingestFromProvider,
};
