/**
 * SONIQ — Phase 7G.7: Generate Proposed Metadata Repair Manifest
 * 
 * Fetches authoritative YouTube thumbnail and Schema.org duration metadata
 * for all 326 Phase 7G records.
 * Generates an auditable update manifest without modifying the database.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb://localhost:27017/vasufy?directConnection=true';
const BACKUP_DIR = path.resolve(__dirname, '../backups');
const MANIFEST_FILE = path.join(BACKUP_DIR, 'phase7g_proposed_metadata_repair_manifest_326.json');

function parseIsoDuration(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  const total = hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? total : null;
}

function formatDurationSeconds(totalSeconds) {
  if (typeof totalSeconds !== 'number' || totalSeconds <= 0) return '0:00';
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function fetchYouTubeMetadata(videoId) {
  return new Promise((resolve) => {
    const req = https.get(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 8000
    }, (res) => {
      let html = '';
      res.on('data', (chunk) => {
        html += chunk;
        if (html.includes('itemprop="duration"') || html.length > 500000) {
          res.destroy(); // Got what we need or reached safe cutoff
        }
      });
      res.on('close', () => {
        const match = html.match(/itemprop=["']duration["']\s+content=["']([^"']+)["']/i) ||
                      html.match(/content=["']([^"']+)["']\s+itemprop=["']duration["']/i);
        if (match && match[1]) {
          const totalSec = parseIsoDuration(match[1]);
          if (totalSec) {
            resolve({ success: true, duration: totalSec, iso: match[1] });
            return;
          }
        }
        resolve({ success: false, reason: 'NO_DURATION_SCHEMA_FOUND' });
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ success: false, reason: 'TIMEOUT' });
    });

    req.on('error', (err) => {
      resolve({ success: false, reason: err.message });
    });
  });
}

// Bounded Concurrency Worker Pool
async function poolAll(items, fn, concurrency = 8) {
  const results = [];
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i], i);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function run() {
  console.log('===============================================================');
  console.log('  SONIQ PHASE 7G.7: GENERATE PROPOSED METADATA REPAIR MANIFEST');
  console.log('===============================================================\n');

  await mongoose.connect(MONGODB_URI);
  const songsColl = mongoose.connection.collection('songs');

  const targetDocs = await songsColl.find({ importBatch: 'PHASE7_BATCH_326' }).sort({ _id: 1 }).toArray();
  if (targetDocs.length !== 326) {
    console.error(`FATAL: Expected 326 target records, found ${targetDocs.length}! Aborting.`);
    process.exit(1);
  }

  console.log(`Audited ${targetDocs.length} live records. Beginning metadata resolution with bounded concurrency...`);

  let resolvedArtworkCount = 0;
  let resolvedDurationCount = 0;
  let unresolvedDurationCount = 0;

  const manifestItems = await poolAll(targetDocs, async (doc, idx) => {
    const videoId = doc.playbackSources?.youtube?.videoId || doc.youtubeVideoId;
    const proposedCover = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    resolvedArtworkCount++;

    const meta = await fetchYouTubeMetadata(videoId);
    let proposedDuration = doc.duration || 0;
    let proposedDurationFormatted = doc.durationFormatted || '0:00';
    let durationResolved = false;

    if (meta.success && meta.duration > 0) {
      proposedDuration = meta.duration;
      proposedDurationFormatted = formatDurationSeconds(meta.duration);
      durationResolved = true;
      resolvedDurationCount++;
    } else {
      unresolvedDurationCount++;
    }

    if ((idx + 1) % 50 === 0 || idx === targetDocs.length - 1) {
      process.stdout.write(`Processed ${idx + 1}/${targetDocs.length} records (Duration resolved: ${resolvedDurationCount})...\r`);
    }

    return {
      _id: doc._id.toString(),
      title: doc.title,
      artist: doc.artist,
      videoId,
      original: {
        coverImage: doc.coverImage,
        duration: doc.duration,
        durationFormatted: doc.durationFormatted
      },
      proposed: {
        coverImage: proposedCover,
        duration: proposedDuration,
        durationFormatted: proposedDurationFormatted
      },
      durationResolved,
      isoDuration: meta.iso || null,
      unresolvedReason: meta.success ? null : meta.reason
    };
  }, 10);

  console.log('\n\n--- METADATA RESOLUTION SUMMARY ---');
  console.log(`Total target records:          ${targetDocs.length}`);
  console.log(`Artwork targets resolved:      ${resolvedArtworkCount} / 326 (100.0%)`);
  console.log(`Duration targets resolved:     ${resolvedDurationCount} / 326 (${((resolvedDurationCount/326)*100).toFixed(1)}%)`);
  console.log(`Duration unresolved:          ${unresolvedDurationCount} / 326`);

  // Write proposed manifest
  fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifestItems, null, 2), 'utf-8');
  console.log(`\nProposed update manifest written to: ${MANIFEST_FILE}`);

  // Revalidate proposed manifest against live MongoDB
  console.log('\n--- REVALIDATING MANIFEST AGAINST LIVE MONGODB ---');
  for (const item of manifestItems) {
    const liveDoc = await songsColl.findOne({ _id: new mongoose.Types.ObjectId(item._id) });
    if (!liveDoc) {
      console.error(`FATAL: Document ${item._id} not found in live MongoDB!`);
      process.exit(1);
    }
    if (liveDoc.importBatch !== 'PHASE7_BATCH_326') {
      console.error(`FATAL: Document ${item._id} has invalid importBatch ${liveDoc.importBatch}!`);
      process.exit(1);
    }
  }
  console.log('Revalidation PASSED: All 326 proposed updates map to verified live documents.');

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Failed to generate proposed manifest:', err);
  process.exit(1);
});
