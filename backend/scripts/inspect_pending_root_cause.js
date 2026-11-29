import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { Song } from '../models/Song.js';
import { authorizeTrackPlayback, sanitizeSongForAudience } from '../services/playbackAuthService.js';

async function runInvestigation() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/vasufy');
  console.log('=== CONNECTED TO MONGODB ===');

  // Breakdown of verificationStatus by provider
  const breakdown = await Song.aggregate([
    {
      $group: {
        _id: { source: '$source', status: '$verificationStatus' },
        count: { $sum: 1 },
        hasAudioUrl: { $sum: { $cond: [{ $and: [{ $ne: ['$audioUrl', null] }, { $ne: ['$audioUrl', ''] }] }, 1, 0] } },
        hasStreamUrl: { $sum: { $cond: [{ $and: [{ $ne: ['$streamUrl', null] }, { $ne: ['$streamUrl', ''] }] }, 1, 0] } },
        hasYoutubeId: { $sum: { $cond: [{ $and: [{ $ne: ['$youtubeVideoId', null] }, { $ne: ['$youtubeVideoId', ''] }] }, 1, 0] } },
        playbackPermittedTrue: { $sum: { $cond: [{ $eq: ['$playbackPermitted', true] }, 1, 0] } }
      }
    },
    { $sort: { '_id.source': 1, '_id.status': 1 } }
  ]);

  console.log('\n--- PROVIDER x STATUS BREAKDOWN ---');
  console.log(JSON.stringify(breakdown, null, 2));

  // Providers to investigate
  const providers = ['audius', 'jamendo', 'archive_org', 'youtube_official'];

  for (const provider of providers) {
    console.log(`\n======================================================`);
    console.log(`INVESTIGATING PROVIDER: ${provider.toUpperCase()}`);
    console.log(`======================================================`);

    const total = await Song.countDocuments({ source: provider });
    const pendingCount = await Song.countDocuments({ source: provider, verificationStatus: 'pending' });
    const verifiedCount = await Song.countDocuments({ source: provider, verificationStatus: 'verified' });
    const restrictedCount = await Song.countDocuments({ source: provider, verificationStatus: 'restricted' });

    console.log(`Total: ${total} | Pending: ${pendingCount} | Verified: ${verifiedCount} | Restricted: ${restrictedCount}`);

    // Sample 5 tracks
    const sample = await Song.find({ source: provider }).limit(5);

    for (let i = 0; i < sample.length; i++) {
      const doc = sample[i];
      console.log(`\n--- [Sample ${i + 1}] "${doc.title}" by "${doc.artist}" (ID: ${doc._id}) ---`);
      console.log(`  verificationStatus: "${doc.verificationStatus}"`);
      console.log(`  playbackPermitted: ${doc.playbackPermitted}`);
      console.log(`  permittedStreamingMethod: "${doc.permittedStreamingMethod}"`);
      console.log(`  sourceTrackId: "${doc.sourceTrackId}"`);
      console.log(`  sourceUrl: "${doc.sourceUrl}"`);
      console.log(`  licenceUrl: "${doc.licenceUrl}"`);
      console.log(`  license: "${doc.license}"`);
      console.log(`  audioUrl: "${doc.audioUrl}"`);
      console.log(`  streamUrl: "${doc.streamUrl}"`);
      console.log(`  youtubeVideoId: "${doc.youtubeVideoId}"`);

      // Test backend authorization
      const authResult = authorizeTrackPlayback(doc);
      console.log(`  authorizeTrackPlayback:`, authResult);

      const sanitizedAudience = sanitizeSongForAudience(doc, { role: 'user' });
      console.log(`  sanitizeSongForAudience (Regular User): isPlayable=${sanitizedAudience.isPlayable}, audioUrl="${sanitizedAudience.audioUrl}", reason="${sanitizedAudience.playbackBlockedReason}"`);

      // Test URL availability if audioUrl or streamUrl exists
      const testUrl = doc.streamUrl || doc.audioUrl;
      if (testUrl) {
        try {
          const t0 = Date.now();
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 6000);
          const headRes = await fetch(testUrl, {
            method: 'HEAD',
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (SONIQ Investigation Probe)' }
          });
          clearTimeout(timeout);
          const elapsed = Date.now() - t0;
          console.log(`  Live URL Test (HEAD): HTTP ${headRes.status} ${headRes.statusText} in ${elapsed}ms | Content-Type: ${headRes.headers.get('content-type')} | Content-Length: ${headRes.headers.get('content-length')}`);
        } catch (err) {
          // If HEAD fails or gives 405 Method Not Allowed, try GET with Range header (first 100 bytes)
          try {
            const t0 = Date.now();
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 6000);
            const getRes = await fetch(testUrl, {
              method: 'GET',
              headers: { 'Range': 'bytes=0-100', 'User-Agent': 'Mozilla/5.0 (SONIQ Investigation Probe)' },
              signal: controller.signal
            });
            clearTimeout(timeout);
            const elapsed = Date.now() - t0;
            console.log(`  Live URL Test (GET Range): HTTP ${getRes.status} in ${elapsed}ms | Content-Type: ${getRes.headers.get('content-type')}`);
          } catch (getErr) {
            console.log(`  Live URL Test FAILED: ${getErr.name} - ${getErr.message}`);
          }
        }
      } else if (doc.youtubeVideoId) {
        // Test YouTube oembed / video availability
        try {
          const t0 = Date.now();
          const oembedRes = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${doc.youtubeVideoId}&format=json`);
          const elapsed = Date.now() - t0;
          console.log(`  YouTube oEmbed Test: HTTP ${oembedRes.status} in ${elapsed}ms (embeddable: ${oembedRes.status === 200})`);
        } catch (ytErr) {
          console.log(`  YouTube oEmbed Test FAILED: ${ytErr.message}`);
        }
      }
    }
  }

  await mongoose.disconnect();
}

runInvestigation().catch(err => {
  console.error('Investigation script error:', err);
  process.exit(1);
});
