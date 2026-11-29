const mongoose = require('mongoose');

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

async function run() {
  await mongoose.connect('mongodb://localhost:27017/vasufy');
  console.log('=== PHASE 1: DATABASE INTEGRITY AUDIT ===');

  const total = await mongoose.connection.collection('songs').countDocuments();
  const hindi = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi' });
  const batch7G = await mongoose.connection.collection('songs').countDocuments({ importBatch: 'PHASE7_BATCH_326' });
  const phase7G = await mongoose.connection.collection('songs').countDocuments({ importPhase: 'Phase 7G' });
  const baseline = await mongoose.connection.collection('songs').countDocuments({ importBatch: { $ne: 'PHASE7_BATCH_326' } });

  console.log(`- Total songs: ${total} (Expected: 4800)`);
  console.log(`- Total Hindi songs: ${hindi} (Expected: 2826)`);
  console.log(`- Records with importBatch PHASE7_BATCH_326: ${batch7G} (Expected: 326)`);
  console.log(`- Records with importPhase Phase 7G: ${phase7G} (Expected: 326)`);
  console.log(`- Baseline records: ${baseline} (Expected: 4474)`);

  const allSongs = await mongoose.connection.collection('songs').find({}).toArray();

  // Check duplicate YouTube IDs
  const ytIds = new Map();
  const duplicateYtIds = [];
  for (const s of allSongs) {
    let vid = null;
    if (s.playbackSources && s.playbackSources.youtube && s.playbackSources.youtube.videoId) vid = s.playbackSources.youtube.videoId;
    else if (s.sourceProvider === 'youtube' && s.sourceId) vid = s.sourceId;
    else if (s.externalIds && s.externalIds.youtube) vid = s.externalIds.youtube;
    else if (s.youtubeVideoId) vid = s.youtubeVideoId;

    if (vid) {
      if (ytIds.has(vid)) {
        duplicateYtIds.push({ vid, song1: ytIds.get(vid), song2: { id: s._id, title: s.title, artist: s.artist } });
      } else {
        ytIds.set(vid, { id: s._id, title: s.title, artist: s.artist });
      }
    }
  }

  console.log(`- Total distinct YouTube IDs: ${ytIds.size}`);
  console.log(`- Duplicate YouTube IDs count: ${duplicateYtIds.length}`);

  // Check duplicate normalized title + artist combinations
  const titleArtistKeys = new Map();
  const duplicateKeys = [];
  for (const s of allSongs) {
    const k = `${norm(s.title)}:::${norm(s.primaryArtist || s.artist)}`;
    if (k.length > 3) {
      if (titleArtistKeys.has(k)) {
        duplicateKeys.push({ key: k, song1: titleArtistKeys.get(k), song2: { id: s._id, title: s.title, artist: s.artist, batch: s.importBatch } });
      } else {
        titleArtistKeys.set(k, { id: s._id, title: s.title, artist: s.artist, batch: s.importBatch });
      }
    }
  }

  console.log(`- Duplicate normalized title+artist keys: ${duplicateKeys.length}`);
  if (duplicateKeys.length > 0) {
    console.log('Sample duplicates:', duplicateKeys.slice(0, 5));
  }

  console.log('\n=== PHASE 2: LICENSING & PLAYBACK SAFETY AUDIT ===');
  const batchRecords = await mongoose.connection.collection('songs').find({ importBatch: 'PHASE7_BATCH_326' }).toArray();

  let licStatusMismatch = 0;
  let audioExtractionMismatch = 0;
  let playbackModeMismatch = 0;
  let verificationStatusValues = {};
  let embedAllowedCount = 0;

  for (const s of batchRecords) {
    if (s.licensingClassification !== 'PENDING_LABEL_CLEARANCE') licStatusMismatch++;
    if (s.playbackSources?.directAudio?.enabled !== false) audioExtractionMismatch++;
    if (s.playbackSources?.youtube?.playbackMode !== 'iframe_player') playbackModeMismatch++;
    if (s.playbackSources?.youtube?.enabled === true) embedAllowedCount++;

    const vStat = s.verificationStatus;
    verificationStatusValues[vStat] = (verificationStatusValues[vStat] || 0) + 1;
  }

  console.log(`- Batch records audited: ${batchRecords.length}`);
  console.log(`- Records with licensingClassification == PENDING_LABEL_CLEARANCE: ${batchRecords.length - licStatusMismatch}/${batchRecords.length}`);
  console.log(`- Records with directAudio.enabled == false: ${batchRecords.length - audioExtractionMismatch}/${batchRecords.length}`);
  console.log(`- Records with youtube.playbackMode == iframe_player: ${batchRecords.length - playbackModeMismatch}/${batchRecords.length}`);
  console.log(`- Records with youtube.enabled == true: ${embedAllowedCount}/${batchRecords.length}`);
  console.log(`- verificationStatus values breakdown:`, verificationStatusValues);

  await mongoose.disconnect();
}

run().catch(err => {
  console.error('Audit error:', err);
  process.exit(1);
});
