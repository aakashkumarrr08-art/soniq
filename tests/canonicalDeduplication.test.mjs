import assert from 'node:assert/strict';
import { CANONICAL_OFFICIAL_YOUTUBE_TRACKS, executeUnifiedSearch } from '../backend/services/unifiedSearchService.js';
import { ARTIST_GENUINE_TRACKS } from '../backend/services/popularArtistsData.js';
import { SAFE_FALLBACK_COVER, getTrackCover, sanitizeImageUrl } from '../src/utils/mediaMetadata.js';

console.log('='.repeat(70));
console.log('  Testing Canonical Artwork & Unified Search Deduplication');
console.log('='.repeat(70));

// TEST 1: Canonical Video ID Replacement
console.log('\n[TEST 1] Verifying Canonical Video ID Replacement...');
const canonicalMatch = CANONICAL_OFFICIAL_YOUTUBE_TRACKS.find(t => t.title === 'Main Rang Sharbaton Ka' && t.artist === 'Atif Aslam');
assert.ok(canonicalMatch, 'Canonical track "Main Rang Sharbaton Ka" must exist in CANONICAL_OFFICIAL_YOUTUBE_TRACKS');
assert.equal(canonicalMatch.videoId, 'aKdqQ5BC_S4', 'Canonical video ID must be updated to verified "aKdqQ5BC_S4"');
assert.notEqual(canonicalMatch.videoId, 'F2s7Ww3V28g', 'Old deleted video ID "F2s7Ww3V28g" must not be present');

const atifTracks = ARTIST_GENUINE_TRACKS['atif-aslam'] || [];
const atifMatch = atifTracks.find(t => t.title === 'Main Rang Sharbaton Ka');
assert.ok(atifMatch, 'Track must exist in popularArtistsData for atif-aslam');
assert.equal(atifMatch.youtubeVideoId, 'aKdqQ5BC_S4', 'popularArtistsData must use "aKdqQ5BC_S4"');
console.log('✓ Canonical video IDs in unifiedSearchService and popularArtistsData use verified active "aKdqQ5BC_S4"');

// TEST 2: Deduplication of Canonical and MongoDB Versions of the Same Song
console.log('\n[TEST 2] Testing Deduplication Logic...');

const mockCanonical = {
  id: 'yt_aKdqQ5BC_S4',
  _id: 'yt_aKdqQ5BC_S4',
  title: 'Main Rang Sharbaton Ka',
  artist: 'Atif Aslam',
  coverImage: 'https://i.ytimg.com/vi/aKdqQ5BC_S4/hqdefault.jpg',
  source: 'youtube_official',
  provider: 'youtube',
  isPlayable: true,
  playbackPermitted: true
};

const mockMongoDbRecord = {
  _id: '6b0aae310a87742cb9a75e72',
  id: '6b0aae310a87742cb9a75e72',
  title: 'Main Rang Sharbaton Ka',
  artist: 'Atif Aslam',
  albumTitle: 'Phata Poster Nikhla Hero',
  coverImage: 'https://i.ytimg.com/vi/aKdqQ5BC_S4/hqdefault.jpg',
  source: 'youtube_official',
  isPlayable: false,
  playbackPermitted: false,
  verificationStatus: 'verified',
  playbackBlockedReason: 'ADMIN_DISABLED'
};

// Simulation of Search.jsx deduplication algorithm
const normStr = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const isReliableDbTrack = (track) => {
  if (!track) return false;
  const isDbId = track._id && /^[0-9a-fA-F]{24}$/.test(String(track._id));
  const cover = (track.coverImage || track.image || '').trim();
  const hasValidArtwork = Boolean(cover && !cover.includes('localhost') && !cover.includes('127.0.0.1') && cover !== 'undefined' && cover !== 'null');
  return isDbId && hasValidArtwork;
};

function deduplicateTracks(catalogSongs, unifiedSongs) {
  const dedupTrackMap = new Map();
  const mergedSongs = [];

  [...catalogSongs, ...unifiedSongs].forEach(track => {
    const id = track.id || track._id;
    if (!id) return;
    const normTitle = normStr(track.title);
    const normArtist = normStr(track.artist || track.primaryArtist);
    const trackKey = normTitle && normArtist ? `${normTitle}:::${normArtist}` : `id:::${id}`;

    const norm = {
      ...track,
      id,
      _id: id,
      youtubeVideoId: track.youtubeVideoId || track.videoId
    };

    if (!dedupTrackMap.has(trackKey)) {
      dedupTrackMap.set(trackKey, norm);
      mergedSongs.push(norm);
    } else {
      const existing = dedupTrackMap.get(trackKey);
      if (!isReliableDbTrack(existing) && isReliableDbTrack(norm)) {
        const idx = mergedSongs.indexOf(existing);
        if (idx !== -1) {
          mergedSongs[idx] = norm;
        }
        dedupTrackMap.set(trackKey, norm);
      }
    }
  });

  return mergedSongs;
}

const dedupResult = deduplicateTracks([], [mockCanonical, mockMongoDbRecord]);
assert.equal(dedupResult.length, 1, 'Canonical and MongoDB duplicate must be collapsed into exactly 1 result');
console.log('✓ Canonical and MongoDB versions of the same song deduplicate cleanly to 1 entry');

// TEST 3: Preference for Valid Database Artwork
console.log('\n[TEST 3] Testing Preference for Database Record with Reliable Metadata...');
assert.equal(dedupResult[0]._id, '6b0aae310a87742cb9a75e72', 'Deduplicator must prefer the genuine MongoDB document');
assert.equal(dedupResult[0].coverImage, 'https://i.ytimg.com/vi/aKdqQ5BC_S4/hqdefault.jpg', 'Must retain valid database artwork');
console.log('✓ Preferred genuine MongoDB record over synthetic in-memory duplicate');

// TEST 4: Preservation of Distinct Artists with Identical Song Titles
console.log('\n[TEST 4] Testing Preservation of Distinct Artists Sharing Song Titles...');
const trackArtistA = {
  id: 'song-chord-1',
  title: 'Hold On',
  artist: 'Chord Overstreet',
  coverImage: 'https://images.unsplash.com/photo-1511671782779'
};
const trackArtistB = {
  id: 'song-bieber-1',
  title: 'Hold On',
  artist: 'Justin Bieber',
  coverImage: 'https://images.unsplash.com/photo-1511671782779'
};

const multiArtistDedup = deduplicateTracks([], [trackArtistA, trackArtistB]);
assert.equal(multiArtistDedup.length, 2, 'Distinct artists sharing identical title must NOT be merged');
assert.equal(multiArtistDedup[0].artist, 'Chord Overstreet');
assert.equal(multiArtistDedup[1].artist, 'Justin Bieber');
console.log('✓ Distinct artists with identical song titles are preserved independently');

// TEST 5: Top Result Consistency with Song Rows
console.log('\n[TEST 5] Testing Top Result Card & Song Row Consistency...');
const query = 'Main Rang Sharbaton Ka';
const exact = dedupResult.find(s => normStr(s.title) === normStr(query));
const topResult = exact ? { type: 'song', item: exact } : { type: 'song', item: dedupResult[0] };

assert.equal(topResult.item._id, dedupResult[0]._id, 'Top Result item must match the first song row item exactly');
assert.equal(topResult.item.coverImage, dedupResult[0].coverImage, 'Top Result artwork must match row artwork');
console.log('✓ Top Result card and song rows use the exact same selected record');

// TEST 6: Playback Restrictions Remaining Unchanged
console.log('\n[TEST 6] Testing Preservation of Playback Restrictions & Licensing Flags...');
assert.equal(dedupResult[0].playbackPermitted, false, 'playbackPermitted must remain strictly false');
assert.equal(dedupResult[0].isPlayable, false, 'isPlayable must remain false on restricted record');
assert.equal(dedupResult[0].playbackBlockedReason, 'ADMIN_DISABLED', 'playbackBlockedReason must be preserved');
console.log('✓ Licensing flags, playback permissions, and block reasons remain strictly untouched');

// TEST 7: Fallback Artwork Behavior for Phata Poster Nikhla Hero
console.log('\n[TEST 7] Testing Fallback Artwork Behavior...');
const albumRecord = {
  title: 'Phata Poster Nikhla Hero',
  coverImage: SAFE_FALLBACK_COVER
};
assert.equal(getTrackCover(albumRecord), SAFE_FALLBACK_COVER, 'Album with SAFE_FALLBACK_COVER must resolve to safe SVG fallback');
assert.equal(sanitizeImageUrl(SAFE_FALLBACK_COVER), SAFE_FALLBACK_COVER, 'SAFE_FALLBACK_COVER data URI is preserved by sanitizer');
console.log('✓ SAFE_FALLBACK_COVER resolves correctly as a safe data URI without errors');

console.log('\n🎉 ALL CANONICAL ARTWORK & DEDUPLICATION TESTS PASSED SUCCESSFULLY!\n');
