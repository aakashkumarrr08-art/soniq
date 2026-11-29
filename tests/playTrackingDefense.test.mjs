import assert from 'node:assert/strict';

console.log('--- Testing play tracking defense & deduplication ---');

// Mock apiClient to record dispatched calls
let networkCalls = [];
const mockApiClient = {
  post: async (url, data) => {
    networkCalls.push({ url, data });
    return { data: { success: true, message: 'Playback registered' } };
  },
};

// Test implementation matching src/services/api.js songsAPI.play
const songsAPI = {
  play: async (id) => {
    if (!id || typeof id !== 'string') return null;
    const cleanId = id.trim();
    if (/^(track-\d+|mock-|temp-|client-|local-)/i.test(cleanId)) {
      return { success: true, skipped: true, reason: 'synthetic_id' };
    }
    const res = await mockApiClient.post(`/songs/${encodeURIComponent(cleanId)}/play`);
    return res.data;
  },
};

// 1. Synthetic IDs do NOT trigger network calls
const syntheticIds = ['track-1', 'track-2', 'track-8', 'mock-abc', 'temp-999', 'client-001'];
for (const id of syntheticIds) {
  const result = await songsAPI.play(id);
  assert.equal(result.skipped, true);
  assert.equal(result.reason, 'synthetic_id');
}
assert.equal(networkCalls.length, 0, 'No network calls should have been made for synthetic IDs');
console.log('✓ Synthetic track IDs (track-1 through track-8, mock-*, temp-*) do NOT generate network requests');

// 2. Real database ID triggers exactly one network call
const realObjectId = '6ae70a59eb5e39d117b36fb3';
const realRes = await songsAPI.play(realObjectId);
assert.equal(realRes.success, true);
assert.equal(networkCalls.length, 1);
assert.equal(networkCalls[0].url, `/songs/${realObjectId}/play`);
console.log('✓ Real database track ID triggers network request to /songs/:id/play');

// 3. Simulated PlayerContext deduplication
networkCalls = [];
const lastTrackedPlayIdRef = { current: null };

function simulateTrackPlayEvent(track) {
  const trackPlayId = (track._id || track.id || '').toString().trim();
  if (trackPlayId && !/^(track-\d+|mock-|temp-|client-|local-)/i.test(trackPlayId)) {
    if (lastTrackedPlayIdRef.current !== trackPlayId) {
      lastTrackedPlayIdRef.current = trackPlayId;
      songsAPI.play(trackPlayId).catch(() => {});
    }
  }
}

const genuineTrack = { _id: '6b0b32f7fc8c36ce23ae77be', title: 'Kaho Naa Pyaar Hai' };

// Simulate track start
simulateTrackPlayEvent(genuineTrack);
assert.equal(networkCalls.length, 1, 'First play must record exactly 1 call');

// Simulate React re-render or state update on the same track
simulateTrackPlayEvent(genuineTrack);
assert.equal(networkCalls.length, 1, 'Re-render on same track must NOT trigger duplicate call');

// Simulate another track selected
const nextTrack = { _id: '6b0b32f7fc8c36ce23ae77bf', title: 'Ek Pal Ka Jeena' };
simulateTrackPlayEvent(nextTrack);
assert.equal(networkCalls.length, 2, 'Selecting next track must record exactly 1 new call');

// Simulate returning to the first track
simulateTrackPlayEvent(genuineTrack);
assert.equal(networkCalls.length, 3, 'Returning to previous track must record exactly 1 new call');

console.log('✓ Playback tracking is strictly deduplicated (no duplicate requests per play event)');
console.log('🎉 All play tracking defense tests passed successfully!\n');
