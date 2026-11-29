const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..', '..');
const csvPath = path.join(projectRoot, 'SONIQ_PHASE7D2_FINAL_APPROVED.csv');
const backupDir = path.join(__dirname, '..', 'backups', 'phase7_pre_import');
const backupPath = path.join(backupDir, 'vasufy_songs_backup_4474.json');

function parseCSVLine(line) {
  return line.match(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g).map(m => m.replace(/^,/, '').replace(/^"(.*)"$/, '$1').replace(/""/g, '"'));
}

function norm(s) {
  if (!s) return '';
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(feat|ft|featuring|remix|version|reprise|audio|video|official|song|from|film|ost)\b/gi, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

async function executeImport() {
  console.log('=== STARTING SONIQ PHASE 7G: AUTHORIZED LIVE IMPORT ===\n');

  await mongoose.connect('mongodb://localhost:27017/vasufy');
  console.log('[STEP 1] Connected to MongoDB vasufy');

  // Verify baseline
  const preSongs = await mongoose.connection.collection('songs').find({}).toArray();
  const preTotal = preSongs.length;
  const preHindi = preSongs.filter(s => s.language === 'Hindi').length;
  console.log(`[BASELINE] Total songs: ${preTotal}, Hindi songs: ${preHindi}`);

  if (preTotal !== 4474 || preHindi !== 2500) {
    throw new Error(`ABORT: Baseline mismatch! Expected 4474 total and 2500 Hindi, found ${preTotal}/${preHindi}`);
  }

  // STEP 1 & 2: Create and verify complete backup
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  fs.writeFileSync(backupPath, JSON.stringify(preSongs, null, 2));
  console.log(`[STEP 2] Backup created at: ${backupPath}`);

  // Re-read backup to verify integrity
  const verifiedBackup = JSON.parse(fs.readFileSync(backupPath, 'utf-8'));
  console.log(`[STEP 2 VERIFY] Re-read backup document count: ${verifiedBackup.length}`);
  if (verifiedBackup.length !== 4474) {
    throw new Error(`ABORT: Backup integrity check failed! Expected 4,474 docs, read ${verifiedBackup.length}`);
  }
  console.log('✅ Backup verified successfully: Exactly 4,474 valid documents.\n');

  // STEP 3: Revalidate all 326 candidates from CSV
  console.log(`[STEP 3] Parsing and revalidating candidates from ${csvPath}...`);
  const rawCsv = fs.readFileSync(csvPath, 'utf-8').trim().split('\n');
  const rows = rawCsv.slice(1);

  if (rows.length !== 326) {
    throw new Error(`ABORT: Manifest row count mismatch! Expected 326, got ${rows.length}`);
  }

  const dbYtIds = new Set();
  const dbNormKeys = new Set();
  preSongs.forEach(s => {
    let vid = null;
    if (s.playbackSources && s.playbackSources.youtube && s.playbackSources.youtube.videoId) vid = s.playbackSources.youtube.videoId;
    else if (s.sourceProvider === 'youtube' && s.sourceId) vid = s.sourceId;
    else if (s.externalIds && s.externalIds.youtube) vid = s.externalIds.youtube;
    if (vid) dbYtIds.add(vid);

    const t = norm(s.title);
    const a = norm(s.primaryArtist || s.artist);
    if (t && a) dbNormKeys.add(`${t}:::${a}`);
  });

  const batchDocs = [];
  const batchYtIds = new Set();
  const batchNormKeys = new Set();

  for (let i = 0; i < rows.length; i++) {
    const cols = parseCSVLine(rows[i]);
    const candidateId = cols[0];
    const title = cols[1];
    const primaryArtist = cols[2];
    const featuredArtists = cols[3] ? cols[3].split(';').map(s => s.trim()).filter(Boolean) : [];
    const albumTitle = cols[4] || 'Single';
    const releaseYear = parseInt(cols[5], 10);
    const era = cols[6];
    const language = cols[7] || 'Hindi';
    const category = cols[8] || 'Bollywood';
    const sourceProvider = cols[9] || 'youtube_official';
    const officialChannel = cols[10];
    const youtubeVideoId = cols[11];
    const videoAvailability = cols[12];
    const embeddability = cols[13];
    const metadataEvidence = cols[14];
    const playbackMethod = cols[16];
    const verificationStatus = cols[17];
    const licensingClassification = cols[18];

    // Assertions
    if (!youtubeVideoId || youtubeVideoId.length !== 11) {
      throw new Error(`ABORT: Invalid YouTube ID "${youtubeVideoId}" at line ${i + 2}`);
    }
    if (embeddability !== 'EMBED_ALLOWED') {
      throw new Error(`ABORT: Embeddability not allowed for "${title}" at line ${i + 2}`);
    }
    if (licensingClassification !== 'PENDING_LABEL_CLEARANCE') {
      throw new Error(`ABORT: Licensing classification not PENDING_LABEL_CLEARANCE for "${title}" at line ${i + 2}`);
    }
    if (isNaN(releaseYear) || releaseYear < 2000 || releaseYear > 2026) {
      throw new Error(`ABORT: Invalid release year ${releaseYear} for "${title}" at line ${i + 2}`);
    }
    if (!['2000-2009', '2010-2019', '2020-2026'].includes(era)) {
      throw new Error(`ABORT: Invalid era "${era}" for "${title}" at line ${i + 2}`);
    }

    // Uniqueness
    if (batchYtIds.has(youtubeVideoId)) {
      throw new Error(`ABORT: Batch duplicate YouTube ID "${youtubeVideoId}" at line ${i + 2}`);
    }
    batchYtIds.add(youtubeVideoId);

    const k = `${norm(title)}:::${norm(primaryArtist)}`;
    if (batchNormKeys.has(k)) {
      throw new Error(`ABORT: Batch duplicate Title+Artist key "${k}" at line ${i + 2}`);
    }
    batchNormKeys.add(k);

    if (dbYtIds.has(youtubeVideoId)) {
      throw new Error(`ABORT: Candidate YouTube ID "${youtubeVideoId}" already exists in MongoDB!`);
    }
    if (dbNormKeys.has(k)) {
      throw new Error(`ABORT: Candidate "${title}" by "${primaryArtist}" already exists in MongoDB!`);
    }

    const doc = {
      title,
      artist: primaryArtist,
      primaryArtist,
      featuredArtists,
      album: null,
      albumTitle,
      releaseYear,
      era,
      language: 'Hindi',
      genre: category,
      category,
      duration: 0,
      audioUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
      youtubeVideoId,
      sourceProvider: 'youtube_official',
      sourceId: youtubeVideoId,
      sourceTrackId: `yt_${youtubeVideoId}`,
      verificationStatus: 'verified',
      licensingClassification: 'PENDING_LABEL_CLEARANCE',
      rightsStatus: 'pending',
      playbackPermitted: true,
      permittedStreamingMethod: 'official_youtube_embed',
      adminPlaybackEnabled: true,
      playbackSources: {
        youtube: {
          enabled: true,
          videoId: youtubeVideoId,
          channel: officialChannel,
          playbackMode: 'iframe_player',
          status: 'available'
        },
        directAudio: {
          enabled: false,
          audioUrl: null,
          status: 'unavailable',
          errorMessage: 'YOUTUBE_EMBED_ONLY_NO_DIRECT_AUDIO_EXTRACTION'
        },
        preferredSource: 'youtube'
      },
      metadataEvidence,
      importBatch: 'PHASE7_BATCH_326',
      importPhase: 'Phase 7G',
      importedAt: new Date()
    };

    batchDocs.push(doc);
  }

  console.log(`✅ All 326 candidates passed strict pre-import revalidation.\n`);

  // STEP 5: Execute inserts inside a MongoDB ACID transaction
  console.log(`[STEP 5] Starting MongoDB ACID Transaction session...`);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Check pre-insert count inside transaction
      const inTxPreCount = await mongoose.connection.collection('songs').countDocuments({}, { session });
      if (inTxPreCount !== 4474) {
        throw new Error(`Transaction pre-count check failed: ${inTxPreCount} !== 4474`);
      }

      console.log(`[STEP 5] Inserting ${batchDocs.length} documents inside transaction...`);
      const insertResult = await mongoose.connection.collection('songs').insertMany(batchDocs, { session });
      console.log(`[STEP 5] insertMany insertedCount: ${insertResult.insertedCount}`);

      if (insertResult.insertedCount !== 326) {
        throw new Error(`Transaction insertCount mismatch: ${insertResult.insertedCount} !== 326`);
      }

      // Verify post-count inside transaction
      const inTxPostCount = await mongoose.connection.collection('songs').countDocuments({}, { session });
      if (inTxPostCount !== 4800) {
        throw new Error(`Transaction post-count check failed: ${inTxPostCount} !== 4800`);
      }

      console.log('[STEP 5] Transaction validations passed inside session.');
    });

    console.log('✅ ACID Transaction committed successfully!\n');
  } catch (txErr) {
    console.error('❌ TRANSACTION FAILED & AUTOMATICALLY ROLLED BACK BY MONGODB:', txErr);
    throw txErr;
  } finally {
    await session.endSession();
  }

  // STEP 6: Post-import verification
  console.log('=== RUNNING POST-IMPORT VERIFICATION ===');
  const postTotal = await mongoose.connection.collection('songs').countDocuments();
  const postHindi = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi' });
  const era1 = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi', era: '2000-2009' });
  const era2 = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi', era: '2010-2019' });
  const era3 = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi', era: '2020-2026' });
  const core = await mongoose.connection.collection('songs').countDocuments({
    $and: [
      { language: 'Hindi' },
      {
        $or: [
          { era: 'unknown' },
          { era: 'historical' },
          { era: 'PRE_2000' },
          { releaseYear: { $exists: false } },
          { releaseYear: null },
          { releaseYear: { $lt: 2000 } }
        ]
      }
    ]
  });

  const batchCount = await mongoose.connection.collection('songs').countDocuments({ importBatch: 'PHASE7_BATCH_326' });

  console.log(`- Total Songs: ${postTotal} (Expected: 4,800) -> ${postTotal === 4800 ? 'PASS' : 'FAIL'}`);
  console.log(`- Hindi Songs: ${postHindi} (Expected: 2,826) -> ${postHindi === 2826 ? 'PASS' : 'FAIL'}`);
  console.log(`- Era 2000–2009: ${era1} (Expected: 243) -> ${era1 === 243 ? 'PASS' : 'FAIL'}`);
  console.log(`- Era 2010–2019: ${era2} (Expected: 339) -> ${era2 === 339 ? 'PASS' : 'FAIL'}`);
  console.log(`- Era 2020–2026: ${era3} (Expected: 309) -> ${era3 === 309 ? 'PASS' : 'FAIL'}`);
  console.log(`- Historical Core: ${core} (Expected: 1,935) -> ${core === 1935 ? 'PASS' : 'FAIL'}`);
  console.log(`- PHASE7_BATCH_326 Count: ${batchCount} (Expected: 326) -> ${batchCount === 326 ? 'PASS' : 'FAIL'}`);

  if (postTotal !== 4800 || postHindi !== 2826 || era1 !== 243 || era2 !== 339 || era3 !== 309 || core !== 1935 || batchCount !== 326) {
    throw new Error('Post-import count verification failed!');
  }

  await mongoose.disconnect();
  console.log('\n=== ALL POST-IMPORT VERIFICATION CHECKS PASSED ===');
}

executeImport().catch(err => {
  console.error('\nIMPORT EXECUTION FAILED:', err);
  process.exit(1);
});
