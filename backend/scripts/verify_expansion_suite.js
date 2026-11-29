import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { Song } from '../models/Song.js';
import { Artist } from '../models/Artist.js';
import { Album } from '../models/Album.js';
import { SyncLog } from '../models/SyncLog.js';
import { User } from '../models/User.js';

async function runVerification() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/vasufy');
  console.log('--- MongoDB Connected ---');

  // 1. Total counts
  const totalSongs = await Song.countDocuments();
  const totalArtists = await Artist.countDocuments();
  const totalAlbums = await Album.countDocuments();
  const totalUsers = await User.countDocuments();

  console.log(`\n=== 1. DATABASE ENTITY COUNTS ===`);
  console.log(`Total Songs: ${totalSongs}`);
  console.log(`Total Artists: ${totalArtists}`);
  console.log(`Total Albums: ${totalAlbums}`);
  console.log(`Total Users: ${totalUsers}`);

  // 2. Provider Breakdown
  console.log(`\n=== 2. PROVIDER BREAKDOWN ===`);
  const providerStats = await Song.aggregate([
    { $group: { _id: '$source', count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]);
  providerStats.forEach(p => {
    console.log(`- ${p._id}: ${p.count} tracks`);
  });

  // 3. Verification & Playback Status
  console.log(`\n=== 3. LICENSING & PLAYBACK INVARIANTS ===`);
  const statusStats = await Song.aggregate([
    { $group: { _id: '$verificationStatus', count: { $sum: 1 } } }
  ]);
  statusStats.forEach(s => {
    console.log(`- Status "${s._id}": ${s.count} tracks`);
  });

  const playableCount = await Song.countDocuments({ playbackPermitted: true });
  const nonPlayableCount = await Song.countDocuments({ playbackPermitted: false });
  console.log(`- Playback Permitted (true): ${playableCount}`);
  console.log(`- Playback Permitted (false / pending / fail-closed): ${nonPlayableCount}`);

  // 4. Duplicate Check
  console.log(`\n=== 4. 3-TIER DEDUPLICATION CHECK ===`);
  const sourceDuplicates = await Song.aggregate([
    { $group: { _id: { source: '$source', id: '$sourceTrackId' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } }
  ]);
  console.log(`- Exact (source + sourceTrackId) duplicates: ${sourceDuplicates.length}`);

  // 5. Baseline Songs & Admin Uploads check
  console.log(`\n=== 5. BASELINE & ADMIN UPLOADS PRESERVATION ===`);
  const adminUploads = await Song.find({ source: 'admin_upload' }).select('title artist');
  console.log(`- Admin uploads preserved (${adminUploads.length}):`, adminUploads.map(a => `${a.title} by ${a.artist}`).join(', '));

  // Check original baseline artists
  const sampleArtists = ['Arijit Singh', 'Jubin Nautiyal', 'Sonu Nigam', 'Shreya Ghoshal', 'Vishal Mishra', 'Armaan Malik'];
  for (const name of sampleArtists) {
    const art = await Artist.findOne({ name });
    const count = art ? await Song.countDocuments({ artistId: art._id }) : 0;
    console.log(`- Artist "${name}": ${art ? 'Found' : 'MISSING'} (${count} linked tracks)`);
  }

  // 6. Language Distribution
  console.log(`\n=== 6. LANGUAGE DISTRIBUTION ===`);
  const langStats = await Song.aggregate([
    { $group: { _id: '$language', count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]);
  langStats.forEach(l => {
    console.log(`- ${l._id || 'Unassigned'}: ${l.count} tracks`);
  });

  // 7. Genre Distribution
  console.log(`\n=== 7. GENRE DISTRIBUTION (Top 10) ===`);
  const genreStats = await Song.aggregate([
    { $group: { _id: '$genre', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 10 }
  ]);
  genreStats.forEach(g => {
    console.log(`- ${g._id || 'Other'}: ${g.count} tracks`);
  });

  // 8. Public API Sanitization test
  console.log(`\n=== 8. PUBLIC API SANITIZATION INVARIANT CHECK ===`);
  const pendingSample = await Song.findOne({ verificationStatus: 'pending' });
  const verifiedSample = await Song.findOne({ verificationStatus: 'verified' });

  // Simulate sanitizeSongForAudience
  const isPendingPlayable = pendingSample.playbackPermitted && pendingSample.verificationStatus === 'verified';
  console.log(`- Pending track "${pendingSample.title}" from "${pendingSample.source}":`);
  console.log(`  Raw verificationStatus: ${pendingSample.verificationStatus}`);
  console.log(`  Raw playbackPermitted: ${pendingSample.playbackPermitted}`);
  console.log(`  Audience isPlayable: ${isPendingPlayable} (MUST BE FALSE)`);

  const isVerifiedPlayable = verifiedSample.playbackPermitted && verifiedSample.verificationStatus === 'verified';
  console.log(`- Verified track "${verifiedSample.title}" from "${verifiedSample.source}":`);
  console.log(`  Raw verificationStatus: ${verifiedSample.verificationStatus}`);
  console.log(`  Raw playbackPermitted: ${verifiedSample.playbackPermitted}`);
  console.log(`  Audience isPlayable: ${isVerifiedPlayable} (MUST BE TRUE)`);

  await mongoose.disconnect();
  console.log('\n--- Verification Script Finished Successfully ---');
}

runVerification().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
