const mongoose = require('mongoose');
const { authorizeTrackPlayback, sanitizeSongForClient } = require('../services/playbackAuthService.js');

async function testPhase7GPlayback() {
  await mongoose.connect('mongodb://localhost:27017/vasufy');
  console.log('=== VERIFYING PHASE 7G TRACKS PLAYBACK AUTHORIZATION ===\n');

  const sampleTracks = await mongoose.connection.collection('songs').find({ importBatch: 'PHASE7_BATCH_326' }).limit(5).toArray();

  for (const track of sampleTracks) {
    console.log(`Track: "${track.title}" | Artist: "${track.primaryArtist}" | Era: ${track.era}`);
    console.log(`- YouTube Video ID: ${track.youtubeVideoId}`);
    console.log(`- Channel: ${track.playbackSources?.youtube?.channel}`);
    console.log(`- DB licensingClassification: ${track.licensingClassification}`);
    console.log(`- DB verificationStatus: ${track.verificationStatus}`);

    // Mode 1 Test
    const mode1Auth = authorizeTrackPlayback(track, null, 'admin_control');
    console.log(`- Mode 1: authorized=${mode1Auth.authorized}, method="${mode1Auth.method}"`);

    // Mode 2 Test
    const mode2Auth = authorizeTrackPlayback(track, null, 'auto_licensing');
    console.log(`- Mode 2: authorized=${mode2Auth.authorized}, reason="${mode2Auth.reason}"`);

    // Sanitization check
    const sanitized = sanitizeSongForClient(track, null, 'admin_control');
    console.log(`- Sanitized audioUrl is null/empty: ${!sanitized.audioUrl}`);
    console.log(`- Sanitized isPlayable: ${sanitized.isPlayable}`);
    console.log(`- Sanitized preferredSource: ${sanitized.playbackSources?.preferredSource}`);
    console.log('------------------------------------------------------------');
  }

  await mongoose.disconnect();
}

testPhase7GPlayback().catch(err => {
  console.error(err);
  process.exit(1);
});
