import assert from 'node:assert/strict';
import {
  isLocalhostUrl,
  sanitizeImageUrl,
  getTrackCover,
  getArtistImage,
  SAFE_FALLBACK_COVER,
  DEFAULT_ARTIST_IMAGE,
} from '../src/utils/mediaMetadata.js';

console.log('--- Testing mediaMetadata.js image sanitization ---');

// 1. isLocalhostUrl detection
assert.equal(isLocalhostUrl('http://localhost:5001/uploads/cover.jpg'), true);
assert.equal(isLocalhostUrl('https://localhost:5001/uploads/cover.jpg'), true);
assert.equal(isLocalhostUrl('http://127.0.0.1:5001/uploads/cover.jpg'), true);
assert.equal(isLocalhostUrl('//localhost:5001/uploads/cover.jpg'), true);
assert.equal(isLocalhostUrl('https://images.unsplash.com/photo-1511671782779'), false);
assert.equal(isLocalhostUrl('https://i.ytimg.com/vi/abc123xyz/hqdefault.jpg'), false);
assert.equal(isLocalhostUrl('/artists/arijit-singh.jpg'), false);
assert.equal(isLocalhostUrl(null), false);
assert.equal(isLocalhostUrl(undefined), false);
console.log('✓ isLocalhostUrl correctly identifies local and remote URLs');

// 2. sanitizeImageUrl in simulated production/remote client
// Simulate production browser window
global.window = {
  location: {
    hostname: 'soniq-web-62ww.onrender.com',
    protocol: 'https:',
  },
};

const blockedUrl = 'http://localhost:5001/uploads/coverImage-1795858524653-98333880.jpg';
assert.equal(sanitizeImageUrl(blockedUrl), SAFE_FALLBACK_COVER);
assert.equal(sanitizeImageUrl(blockedUrl, 'CUSTOM_FALLBACK'), 'CUSTOM_FALLBACK');

const validCdnUrl = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80';
assert.equal(sanitizeImageUrl(validCdnUrl), validCdnUrl);

const validStaticUrl = '/artists/arijit-singh.jpg';
assert.equal(sanitizeImageUrl(validStaticUrl), validStaticUrl);

assert.equal(sanitizeImageUrl(''), SAFE_FALLBACK_COVER);
assert.equal(sanitizeImageUrl('undefined'), SAFE_FALLBACK_COVER);
assert.equal(sanitizeImageUrl(null), SAFE_FALLBACK_COVER);
console.log('✓ sanitizeImageUrl defends against localhost leaks and invalid URLs');

// 3. getTrackCover multi-tier fallback
// If track has localhost cover, but valid YouTube videoId, derive YouTube thumbnail
const ytTrackWithLocalhostCover = {
  title: 'Tum Hi Ho',
  coverImage: blockedUrl,
  youtubeVideoId: 'Umqb9KENgmk',
};
assert.equal(getTrackCover(ytTrackWithLocalhostCover), 'https://i.ytimg.com/vi/Umqb9KENgmk/hqdefault.jpg');

// If track has localhost cover and NO videoId, falls back to safe SVG cover
const localTrackWithoutVideo = {
  title: 'Local Test Track',
  coverImage: blockedUrl,
};
assert.equal(getTrackCover(localTrackWithoutVideo), SAFE_FALLBACK_COVER);

// If track has valid CDN image, preserves it
const cdnTrack = {
  title: 'Valid CDN Track',
  coverImage: validCdnUrl,
};
assert.equal(getTrackCover(cdnTrack), validCdnUrl);
console.log('✓ getTrackCover accurately falls back to YouTube thumbnail or SVG');

// 4. getArtistImage
const artistWithLocalhost = {
  name: 'Arijit Singh',
  image: blockedUrl,
};
assert.equal(getArtistImage(artistWithLocalhost), DEFAULT_ARTIST_IMAGE);

const artistWithStaticImage = {
  name: 'Arijit Singh',
  image: '/artists/arijit-singh.jpg',
};
assert.equal(getArtistImage(artistWithStaticImage), '/artists/arijit-singh.jpg');
console.log('✓ getArtistImage accurately sanitizes artist portrait artwork');

delete global.window;
console.log('🎉 All mediaMetadata tests passed successfully!\n');
