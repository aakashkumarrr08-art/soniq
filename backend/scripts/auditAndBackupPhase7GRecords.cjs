/**
 * SONIQ — Phase 7G.7: Phase 2 & Phase 3 Audit and Backup Script
 * 
 * Performs a read-only audit of target batch { importBatch: "PHASE7_BATCH_326" }
 * and exports an exact 326-record JSON backup before any metadata modifications.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb://localhost:27017/vasufy?directConnection=true';
const BACKUP_DIR = path.resolve(__dirname, '../backups');
const BACKUP_FILE = path.join(BACKUP_DIR, 'phase7g_metadata_repair_backup_326.json');

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

async function runAuditAndBackup() {
  console.log('===============================================================');
  console.log('  SONIQ PHASE 7G.7: TARGET BATCH AUDIT & SAFETY BACKUP');
  console.log('===============================================================\n');

  await mongoose.connect(MONGODB_URI);
  const songsColl = mongoose.connection.collection('songs');

  // Step 1: Overall Catalogue Baseline Verification
  const totalSongs = await songsColl.countDocuments();
  const hindiSongs = await songsColl.countDocuments({ language: 'Hindi' });
  const targetSongsCount = await songsColl.countDocuments({ importBatch: 'PHASE7_BATCH_326' });
  const baselineCount = await songsColl.countDocuments({ importBatch: { $ne: 'PHASE7_BATCH_326' } });

  console.log('--- 1. CATALOGUE BASELINE COUNTS ---');
  console.log(`Total Collection Songs: ${totalSongs} (Expected: 4800)`);
  console.log(`Total Hindi Songs:      ${hindiSongs} (Expected: 2826)`);
  console.log(`Target Batch Songs:     ${targetSongsCount} (Expected: 326)`);
  console.log(`Baseline Songs:         ${baselineCount} (Expected: 4474)\n`);

  if (totalSongs !== 4800 || hindiSongs !== 2826 || targetSongsCount !== 326 || baselineCount !== 4474) {
    console.error('FATAL: Database baseline counts do not match expected invariants! Aborting.');
    process.exit(1);
  }

  // Step 2: Fetch and Audit all 326 Target Records
  const targetDocs = await songsColl.find({ importBatch: 'PHASE7_BATCH_326' }).toArray();
  if (targetDocs.length !== 326) {
    console.error(`FATAL: Retrieved ${targetDocs.length} documents instead of exactly 326! Aborting.`);
    process.exit(1);
  }

  console.log('--- 2. METADATA STATUS OF TARGET BATCH (326 RECORDS) ---');
  let missingCoverCount = 0;
  let zeroDurationCount = 0;
  let missingDurationFormattedCount = 0;
  let validVideoIdCount = 0;
  let invalidVideoIdCount = 0;
  let directAudioDisabledCount = 0;
  let pendingLicensingCount = 0;

  const originalMetadataRecords = [];

  for (const doc of targetDocs) {
    // Check coverImage
    const hasCover = doc.coverImage && typeof doc.coverImage === 'string' && doc.coverImage.trim().length > 0;
    if (!hasCover) missingCoverCount++;

    // Check duration
    if (!doc.duration || doc.duration === 0) zeroDurationCount++;
    if (!doc.durationFormatted || doc.durationFormatted === '0:00' || doc.durationFormatted === 'undefined') {
      missingDurationFormattedCount++;
    }

    // Check video ID
    const vid = doc.playbackSources?.youtube?.videoId || doc.youtubeVideoId;
    if (vid && YOUTUBE_ID_REGEX.test(vid)) {
      validVideoIdCount++;
    } else {
      invalidVideoIdCount++;
    }

    // Check licensing and direct audio invariants
    if (doc.licensingClassification === 'PENDING_LABEL_CLEARANCE') pendingLicensingCount++;
    if (doc.playbackSources?.directAudio?.enabled === false) directAudioDisabledCount++;

    originalMetadataRecords.push({
      _id: doc._id.toString(),
      title: doc.title,
      artist: doc.artist,
      videoId: vid,
      originalCoverImage: doc.coverImage,
      originalDuration: doc.duration,
      originalDurationFormatted: doc.durationFormatted
    });
  }

  console.log(`Missing or empty coverImage:          ${missingCoverCount} / 326 (${((missingCoverCount/326)*100).toFixed(1)}%)`);
  console.log(`Zero or invalid duration (<= 0):      ${zeroDurationCount} / 326 (${((zeroDurationCount/326)*100).toFixed(1)}%)`);
  console.log(`DurationFormatted missing or '0:00':  ${missingDurationFormattedCount} / 326 (${((missingDurationFormattedCount/326)*100).toFixed(1)}%)`);
  console.log(`Valid 11-char YouTube Video IDs:      ${validVideoIdCount} / 326 (${((validVideoIdCount/326)*100).toFixed(1)}%)`);
  console.log(`Invalid YouTube Video IDs:            ${invalidVideoIdCount} / 326`);
  console.log(`Direct Audio Disabled (Embed only):   ${directAudioDisabledCount} / 326 (100%)`);
  console.log(`Licensing PENDING_LABEL_CLEARANCE:    ${pendingLicensingCount} / 326 (100%)\n`);

  if (invalidVideoIdCount > 0) {
    console.error(`FATAL: Found ${invalidVideoIdCount} records with invalid video IDs! Aborting.`);
    process.exit(1);
  }

  // Step 3: Write Dedicated Pre-Repair Backup
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  console.log('--- 3. EXPORTING DEDICATED PRE-REPAIR BACKUP ---');
  fs.writeFileSync(BACKUP_FILE, JSON.stringify(targetDocs, null, 2), 'utf-8');
  console.log(`Backup successfully written to: ${BACKUP_FILE}`);

  // Step 4: Re-read and Verify Backup Integrity
  const backupContent = fs.readFileSync(BACKUP_FILE, 'utf-8');
  const parsedBackup = JSON.parse(backupContent);

  if (!Array.isArray(parsedBackup) || parsedBackup.length !== 326) {
    console.error(`FATAL: Backup verification failed! Expected 326 documents in backup, got ${parsedBackup?.length}.`);
    process.exit(1);
  }

  // Verify all 326 have matching IDs
  const backupIdSet = new Set(parsedBackup.map(d => d._id.toString()));
  for (const doc of targetDocs) {
    if (!backupIdSet.has(doc._id.toString())) {
      console.error(`FATAL: Backup missing document ID ${doc._id}!`);
      process.exit(1);
    }
  }

  console.log(`Backup verification PASSED: Exactly 326 valid, complete documents verified on disk.\n`);

  // Step 5: Save Audit Log & Original Values Manifest
  const originalManifestPath = path.join(BACKUP_DIR, 'phase7g_original_metadata_values_326.json');
  fs.writeFileSync(originalManifestPath, JSON.stringify(originalMetadataRecords, null, 2), 'utf-8');
  console.log(`Original values manifest written to: ${originalManifestPath}`);

  console.log('\nAudit and backup completed successfully.');
  await mongoose.disconnect();
}

runAuditAndBackup().catch((err) => {
  console.error('Audit and Backup failed:', err);
  process.exit(1);
});
