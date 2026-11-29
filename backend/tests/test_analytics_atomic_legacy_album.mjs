import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Song } from '../models/Song.js';
import { recordPlaybackAnalytics } from '../services/analyticsService.js';

const LOCAL_MONGO_URI = process.env.LOCAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/vasufy?directConnection=true';

console.log('--- Testing atomic analytics play count updates with legacy string album ---');

async function run() {
  await mongoose.connect(LOCAL_MONGO_URI);

  try {
    const rawCollection = mongoose.connection.db.collection('songs');

    // 1. Insert a raw document with string album (simulating legacy data)
    const testDocId = new mongoose.Types.ObjectId();
    await rawCollection.insertOne({
      _id: testDocId,
      title: 'Legacy Album Test Track',
      artist: 'Test Artist',
      album: 'Legacy String Album Title (Not ObjectId)', // <--- Anomaly under test
      albumTitle: 'Legacy String Album Title',
      duration: 210,
      coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4',
      audioUrl: 'https://example.com/audio.mp3',
      genre: 'Bollywood',
      plays: 10,
      realPlays: 5,
      demoPlays: 5,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // 2. Fetch the document using Mongoose Song model
    const testSong = await Song.findById(testDocId);
    assert.ok(testSong, 'Test song must be queryable');

    // 3. Record playback analytics using the updated service
    const analyticsResult = await recordPlaybackAnalytics(testSong, null);

    // 4. Invariant checks
    assert.equal(analyticsResult.realPlays, 6, 'realPlays must increment from 5 to 6');
    assert.equal(analyticsResult.plays, 11, 'plays must increment from 10 to 11');
    assert.equal(analyticsResult.demoPlays, 5, 'demoPlays must remain unchanged at 5');
    assert.equal(analyticsResult.plays, analyticsResult.demoPlays + analyticsResult.realPlays, 'Arithmetic invariant plays = demoPlays + realPlays must hold');

    // 5. Database persistence check
    const refreshedDoc = await rawCollection.findOne({ _id: testDocId });
    assert.equal(refreshedDoc.realPlays, 6, 'Persisted realPlays must be 6');
    assert.equal(refreshedDoc.plays, 11, 'Persisted plays must be 11');
    assert.equal(refreshedDoc.album, 'Legacy String Album Title (Not ObjectId)', 'Legacy album field must NOT be modified or stripped');

    console.log('✓ Atomic update successfully incremented play counters without triggering schema validation');
    console.log('✓ Legacy string album field was preserved intact');
    console.log('✓ Invariant plays = demoPlays + realPlays preserved');

    // 6. Cleanup test document
    await rawCollection.deleteOne({ _id: testDocId });
    console.log('✓ Test artifact cleaned up successfully');

    console.log('🎉 Atomic analytics test passed!\n');
  } finally {
    await mongoose.disconnect();
  }
}

run().catch(err => {
  console.error('Test failed with error:', err);
  process.exit(1);
});
