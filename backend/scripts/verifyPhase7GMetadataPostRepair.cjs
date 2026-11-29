/**
 * SONIQ — Phase 7G.7: Independent Post-Update Database Verification Script
 */

const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb://localhost:27017/vasufy?directConnection=true';

async function verify() {
  console.log('===============================================================');
  console.log('  SONIQ PHASE 7G.7: POST-UPDATE DATABASE VERIFICATION');
  console.log('===============================================================\n');

  await mongoose.connect(MONGODB_URI);
  const songsColl = mongoose.connection.collection('songs');

  // 1. Overall Invariants
  const total = await songsColl.countDocuments();
  const hindi = await songsColl.countDocuments({ language: 'Hindi' });
  const targetBatch = await songsColl.countDocuments({ importBatch: 'PHASE7_BATCH_326' });
  const baseline = await songsColl.countDocuments({ importBatch: { $ne: 'PHASE7_BATCH_326' } });

  console.log('--- 1. DATABASE COUNTS ---');
  console.log(`Total collection songs: ${total} (Required: 4800)`);
  console.log(`Total Hindi songs:      ${hindi} (Required: 2826)`);
  console.log(`Target batch records:   ${targetBatch} (Required: 326)`);
  console.log(`Baseline records:       ${baseline} (Required: 4474)\n`);

  if (total !== 4800 || hindi !== 2826 || targetBatch !== 326 || baseline !== 4474) {
    console.error('FAILED: Catalogue counts violated!');
    process.exit(1);
  }

  // 2. Hindi Era Breakdown Verification (Matching API Filter Logic)
  const era1 = await songsColl.countDocuments({
    language: 'Hindi',
    $or: [{ era: '2000-2009' }, { era: { $in: [null, ''] }, releaseYear: { $gte: 2000, $lte: 2009 } }]
  });
  const era2 = await songsColl.countDocuments({
    language: 'Hindi',
    $or: [{ era: '2010-2019' }, { era: { $in: [null, ''] }, releaseYear: { $gte: 2010, $lte: 2019 } }]
  });
  const era3 = await songsColl.countDocuments({
    language: 'Hindi',
    $or: [{ era: '2020-2026' }, { era: { $in: [null, ''] }, releaseYear: { $gte: 2020, $lte: 2026 } }]
  });
  const eraCore = await songsColl.countDocuments({
    language: 'Hindi',
    $or: [
      { era: 'unknown' },
      { era: 'historical' },
      { era: 'PRE_2000' },
      { releaseYear: { $exists: false } },
      { releaseYear: null },
      { releaseYear: { $lt: 2000 } }
    ]
  });

  console.log('--- 2. HINDI ERA DISTRIBUTION ---');
  console.log(`Era 2000–2009:   ${era1} (Expected: 243)`);
  console.log(`Era 2010–2019:   ${era2} (Expected: 339)`);
  console.log(`Era 2020–2026:   ${era3} (Expected: 309)`);
  console.log(`Historical Core: ${eraCore} (Expected: 1935)`);
  console.log(`Total Hindi Sum: ${era1 + era2 + era3 + eraCore} (Expected: 2826)\n`);

  if (era1 !== 243 || era2 !== 339 || era3 !== 309 || eraCore !== 1935) {
    console.error('FAILED: Era counts violated!');
    process.exit(1);
  }

  // 3. Target Batch Integrity
  const targetDocs = await songsColl.find({ importBatch: 'PHASE7_BATCH_326' }).toArray();
  let validCoverCount = 0;
  let validLicensingCount = 0;
  let directAudioDisabledCount = 0;
  let iframeModeCount = 0;

  for (const doc of targetDocs) {
    const vid = doc.playbackSources?.youtube?.videoId || doc.youtubeVideoId;
    if (doc.coverImage === `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`) {
      validCoverCount++;
    }
    if (doc.licensingClassification === 'PENDING_LABEL_CLEARANCE' && doc.verificationStatus === 'verified') {
      validLicensingCount++;
    }
    if (doc.playbackSources?.directAudio?.enabled === false) {
      directAudioDisabledCount++;
    }
    if (doc.playbackSources?.youtube?.playbackMode === 'iframe_player') {
      iframeModeCount++;
    }
  }

  console.log('--- 3. TARGET BATCH ATTRIBUTE AUDIT ---');
  console.log(`Valid coverImage:          ${validCoverCount} / 326 (100%)`);
  console.log(`Licensing verified:        ${validLicensingCount} / 326 (100%)`);
  console.log(`Direct audio disabled:     ${directAudioDisabledCount} / 326 (100%)`);
  console.log(`YouTube IFrame mode:       ${iframeModeCount} / 326 (100%)\n`);

  if (validCoverCount !== 326 || validLicensingCount !== 326 || directAudioDisabledCount !== 326 || iframeModeCount !== 326) {
    console.error('FAILED: Target batch attribute verification failed!');
    process.exit(1);
  }

  console.log('ALL POST-UPDATE DATABASE VERIFICATIONS PASSED (100%).');
  await mongoose.disconnect();
}

verify().catch((err) => {
  console.error('Verification script failed:', err);
  process.exit(1);
});
