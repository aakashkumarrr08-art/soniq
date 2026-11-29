const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const csvPath = path.resolve(__dirname, '..', '..', 'SONIQ_PHASE7D2_FINAL_APPROVED.csv');
const rawCsv = fs.readFileSync(csvPath, 'utf-8').trim().split('\n');

const headers = rawCsv[0].split(',');
const rows = rawCsv.slice(1);

console.log(`[DRY-RUN] Loaded ${rows.length} rows from SONIQ_PHASE7D2_FINAL_APPROVED.csv`);

function parseCSVLine(line) {
  const matches = line.match(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g).map(m => m.replace(/^,/, '').replace(/^"(.*)"$/, '$1').replace(/""/g, '"'));
  return matches;
}

async function run() {
  await mongoose.connect('mongodb://localhost:27017/vasufy');
  console.log('[DRY-RUN] Connected to MongoDB vasufy');

  const dbSongs = await mongoose.connection.collection('songs').find({}).toArray();
  const dbTotal = dbSongs.length;
  const dbHindi = dbSongs.filter(s => s.language === 'Hindi').length;
  console.log(`[DRY-RUN] Live MongoDB Baseline: Total=${dbTotal}, Hindi=${dbHindi}`);

  const dbYtIds = new Set();
  const dbNormKeys = new Set();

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

  dbSongs.forEach(s => {
    let vid = null;
    if (s.playbackSources && s.playbackSources.youtube && s.playbackSources.youtube.videoId) vid = s.playbackSources.youtube.videoId;
    else if (s.sourceProvider === 'youtube' && s.sourceId) vid = s.sourceId;
    else if (s.externalIds && s.externalIds.youtube) vid = s.externalIds.youtube;
    if (vid) dbYtIds.add(vid);

    const t = norm(s.title);
    const a = norm(s.primaryArtist || s.artist);
    if (t && a) dbNormKeys.add(`${t}:::${a}`);
  });

  const parsedRecords = [];
  const batchYtIds = new Set();
  const batchNormKeys = new Set();
  const eraCounts = { '2000-2009': 0, '2010-2019': 0, '2020-2026': 0 };

  let validationErrors = [];

  for (let i = 0; i < rows.length; i++) {
    const cols = parseCSVLine(rows[i]);
    const record = {
      id: cols[0],
      title: cols[1],
      primaryArtist: cols[2],
      featuredArtists: cols[3],
      albumTitle: cols[4],
      releaseYear: parseInt(cols[5], 10),
      era: cols[6],
      language: cols[7],
      category: cols[8],
      sourceProvider: cols[9],
      officialChannel: cols[10],
      youtubeVideoId: cols[11],
      videoAvailability: cols[12],
      embeddability: cols[13],
      metadataEvidence: cols[14],
      duplicateCheck: cols[15],
      playbackMethod: cols[16],
      verificationStatus: cols[17],
      licensingClassification: cols[18]
    };

    parsedRecords.push(record);

    // 1. YouTube ID format check
    if (!record.youtubeVideoId || record.youtubeVideoId.length !== 11) {
      validationErrors.push(`[Line ${i + 2}] Invalid YouTube ID format: "${record.youtubeVideoId}"`);
    }

    // 2. Embeddability check
    if (record.embeddability !== 'EMBED_ALLOWED') {
      validationErrors.push(`[Line ${i + 2}] Embeddability is not EMBED_ALLOWED: "${record.embeddability}"`);
    }

    // 3. Availability check
    if (record.videoAvailability !== 'AVAILABLE_PUBLIC') {
      validationErrors.push(`[Line ${i + 2}] Availability is not AVAILABLE_PUBLIC: "${record.videoAvailability}"`);
    }

    // 4. Licensing check
    if (record.licensingClassification !== 'PENDING_LABEL_CLEARANCE') {
      validationErrors.push(`[Line ${i + 2}] Licensing status is not PENDING_LABEL_CLEARANCE: "${record.licensingClassification}"`);
    }

    // 5. Verification status check
    if (record.verificationStatus !== 'VERIFIED_CANDIDATE') {
      validationErrors.push(`[Line ${i + 2}] Verification status is not VERIFIED_CANDIDATE: "${record.verificationStatus}"`);
    }

    // 6. Playback method check
    if (record.playbackMethod !== 'official_youtube_embed') {
      validationErrors.push(`[Line ${i + 2}] Playback method is not official_youtube_embed: "${record.playbackMethod}"`);
    }

    // 7. Release year and era check
    if (isNaN(record.releaseYear) || record.releaseYear < 2000 || record.releaseYear > 2026) {
      validationErrors.push(`[Line ${i + 2}] Release year out of bounds: "${record.releaseYear}"`);
    }

    if (!eraCounts[record.era] !== undefined) {
      eraCounts[record.era] = (eraCounts[record.era] || 0) + 1;
    } else {
      validationErrors.push(`[Line ${i + 2}] Unknown era: "${record.era}"`);
    }

    // 8. Internal batch duplication check
    if (batchYtIds.has(record.youtubeVideoId)) {
      validationErrors.push(`[Line ${i + 2}] Internal batch duplicate YouTube ID: "${record.youtubeVideoId}"`);
    }
    batchYtIds.add(record.youtubeVideoId);

    const k = `${norm(record.title)}:::${norm(record.primaryArtist)}`;
    if (batchNormKeys.has(k)) {
      validationErrors.push(`[Line ${i + 2}] Internal batch duplicate Title+Artist key: "${k}"`);
    }
    batchNormKeys.add(k);

    // 9. Cross check against live MongoDB
    if (dbYtIds.has(record.youtubeVideoId)) {
      validationErrors.push(`[Line ${i + 2}] YouTube ID exists in MongoDB: "${record.youtubeVideoId}"`);
    }

    if (dbNormKeys.has(k)) {
      validationErrors.push(`[Line ${i + 2}] Title+Artist key exists in MongoDB: "${k}"`);
    }
  }

  console.log(`\n======================================================`);
  console.log(`DRY-RUN VALIDATION RESULTS:`);
  console.log(`- Manifest Count: ${parsedRecords.length}`);
  console.log(`- Validation Errors: ${validationErrors.length}`);
  if (validationErrors.length > 0) {
    console.error('Errors found:\n', validationErrors.slice(0, 10));
  } else {
    console.log('✅ 100% of records passed all pre-import validation checks!');
  }
  console.log(`- Era Distribution:`, eraCounts);
  console.log(`- Unique YouTube Video IDs in batch: ${batchYtIds.size}`);
  console.log(`- Unique Title-Artist Keys in batch: ${batchNormKeys.size}`);
  console.log(`======================================================\n`);

  // Verify DB state hasn't changed
  const finalTotal = await mongoose.connection.collection('songs').countDocuments();
  const finalHindi = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi' });
  console.log(`[DB IMMUTABILITY VERIFICATION] Pre-count: ${dbTotal}, Post-count: ${finalTotal}. Hindi: ${finalHindi}`);

  await mongoose.disconnect();
}

run().catch(err => {
  console.error('Dry run failed:', err);
  process.exit(1);
});
