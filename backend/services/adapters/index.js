import { BaseAdapter } from './BaseAdapter.js';
import { JamendoAdapter } from './JamendoAdapter.js';
import { AudiusAdapter } from './AudiusAdapter.js';
import { ArchiveOrgAdapter } from './ArchiveOrgAdapter.js';
import { FreeMusicArchiveAdapter } from './FreeMusicArchiveAdapter.js';
import { MusopenAdapter } from './MusopenAdapter.js';
import { DirectArtistUploadAdapter } from './DirectArtistUploadAdapter.js';
import { YouTubeAdapter } from './YouTubeAdapter.js';

const adapters = {
  jamendo: new JamendoAdapter(),
  audius: new AudiusAdapter(),
  archive_org: new ArchiveOrgAdapter(),
  youtube: new YouTubeAdapter(),
  free_music_archive: new FreeMusicArchiveAdapter(),
  musopen: new MusopenAdapter(),
  direct_upload: new DirectArtistUploadAdapter(),
};

/**
 * Retrieve a registered provider adapter instance by name.
 * @param {string} providerName e.g. 'jamendo', 'audius', 'archive_org', 'free_music_archive', 'musopen', 'direct_upload'
 * @returns {BaseAdapter}
 */
export function getAdapter(providerName) {
  const key = String(providerName || '').toLowerCase().trim();
  const adapter = adapters[key];
  if (!adapter) {
    throw new Error(`Unsupported or unconfigured music provider adapter: "${providerName}"`);
  }
  return adapter;
}

/**
 * List all supported provider identifiers.
 * @returns {string[]}
 */
export function getSupportedProviders() {
  return Object.keys(adapters);
}

export {
  BaseAdapter,
  JamendoAdapter,
  AudiusAdapter,
  ArchiveOrgAdapter,
  FreeMusicArchiveAdapter,
  MusopenAdapter,
  DirectArtistUploadAdapter,
  YouTubeAdapter,
};
