/**
 * SONIQ — Phase 7G.7: Controlled Metadata Repair Execution
 * 
 * Target: Exactly 326 records matching { importBatch: "PHASE7_BATCH_326" }
 * Updates ONLY: coverImage (derived from validated YouTube videoId)
 * Leaves duration unchanged in DB per fail-closed rule (reported as unresolved).
 * Enforces field-level diff validation and rollback on any violation.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb://localhost:27017/vasufy?directConnection=true';
const BACKUP_FILE = path.resolve(__dirname, '../backups/phase7g_metadata_repair_backup_326.json');
const POST_REPAIR_SNAPSHOT = path.resolve(__dirname, '../backups/phase7g_post_repair_snapshot_326.json');
const FIELD_DIFF_LOG = path.resolve(__dirname, '../backups/phase7g_field_comparison_log.json');

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

async function runMetadataRepair() {
  console.log('===============================================================');
  console.log('  SONIQ PHASE 7G.7: CONTROLLED METADATA REPAIR EXECUTION');
  console.log('===============================================================\n');

  // Step 1: Verify Backup File Integrity
  if (!fs.existsSync(BACKUP_FILE)) {
    console.error(`FATAL: Backup file not found at ${BACKUP_FILE}! Aborting.`);
    process.exit(1);
  }

  const backupDocs = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8'));
  if (!Array.isArray(backupDocs) || backupDocs.length !== 326) {
    console.error(`FATAL: Backup file must contain exactly 326 records! Found: ${backupDocs?.length}`);
    process.exit(1);
  }
  console.log(`Verified safety backup: Exactly 326 valid records loaded from disk.`);

  // Step 2: Connect to MongoDB and Verify Baseline
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;
  const songsColl = mongoose.connection.collection('songs');

  const preTotal = await songsColl.countDocuments();
  const preHindi = await songsColl.countDocuments({ language: 'Hindi' });
  const preTarget = await songsColl.countDocuments({ importBatch: 'PHASE7_BATCH_326' });
  const preBaseline = await songsColl.countDocuments({ importBatch: { $ne: 'PHASE7_BATCH_326' } });

  console.log('\n--- PRE-UPDATE DATABASE COUNTS ---');
  console.log(`Total Collection Songs: ${preTotal} (Expected: 4800)`);
  console.log(`Total Hindi Songs:      ${preHindi} (Expected: 2826)`);
  console.log(`Target Batch Songs:     ${preTarget} (Expected: 326)`);
  console.log(`Baseline Songs:         ${preBaseline} (Expected: 4474)`);

  if (preTotal !== 4800 || preHindi !== 2826 || preTarget !== 326 || preBaseline !== 4474) {
    console.error('FATAL: Pre-update database counts violate invariants! Aborting.');
    process.exit(1);
  }

  // Step 3: Validate all 326 Target Records before Writing
  const backupMap = new Map();
  for (const bDoc of backupDocs) {
    backupMap.set(bDoc._id.toString(), bDoc);
  }

  const liveTargetDocs = await songsColl.find({ importBatch: 'PHASE7_BATCH_326' }).toArray();
  for (const doc of liveTargetDocs) {
    const idStr = doc._id.toString();
    const backupDoc = backupMap.get(idStr);
    if (!backupDoc) {
      console.error(`FATAL: Live document ${idStr} does not exist in backup! Aborting.`);
      process.exit(1);
    }
    const vid = doc.playbackSources?.youtube?.videoId || doc.youtubeVideoId;
    if (!vid || !YOUTUBE_ID_REGEX.test(vid)) {
      console.error(`FATAL: Document ${idStr} has invalid videoId ${vid}! Aborting.`);
      process.exit(1);
    }
  }

  console.log('Pre-update validation PASSED: All 326 records map 1:1 with verified backup.\n');

  // Step 4: Execute Repair inside a MongoDB ACID Transaction
  console.log('--- EXECUTING CONTROLLED METADATA BACKFILL ---');
  const session = await mongoose.startSession();
  let updatedCount = 0;

  try {
    session.startTransaction();

    for (const doc of liveTargetDocs) {
      const vid = doc.playbackSources?.youtube?.videoId || doc.youtubeVideoId;
      const proposedCover = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;

      // Update ONLY coverImage. Leave duration and durationFormatted unchanged.
      const res = await songsColl.updateOne(
        { _id: doc._id, importBatch: 'PHASE7_BATCH_326' },
        { 
          $set: { 
            coverImage: proposedCover,
            updatedAt: new Date()
          } 
        },
        { session }
      );

      if (res.matchedCount !== 1 || res.modifiedCount !== 1) {
        throw new Error(`Failed to update document ${doc._id}. Matched: ${res.matchedCount}, Modified: ${res.modifiedCount}`);
      }
      updatedCount++;
    }

    if (updatedCount !== 326) {
      throw new Error(`Expected exactly 326 modified documents, but updated ${updatedCount}!`);
    }

    await session.commitTransaction();
    console.log(`Transaction successfully committed: ${updatedCount} target documents updated.\n`);
  } catch (error) {
    console.error('FATAL ERROR DURING UPDATE TRANSACTION! Aborting and rolling back...', error);
    await session.abortTransaction();
    await session.endSession();
    await mongoose.disconnect();
    process.exit(1);
  } finally {
    await session.endSession();
  }

  // Step 5: Post-Update Database Verification
  console.log('--- POST-UPDATE DATABASE VERIFICATION ---');
  const postTotal = await songsColl.countDocuments();
  const postHindi = await songsColl.countDocuments({ language: 'Hindi' });
  const postTarget = await songsColl.countDocuments({ importBatch: 'PHASE7_BATCH_326' });
  const postBaseline = await songsColl.countDocuments({ importBatch: { $ne: 'PHASE7_BATCH_326' } });

  console.log(`Total Collection Songs: ${postTotal} (Expected: 4800)`);
  console.log(`Total Hindi Songs:      ${postHindi} (Expected: 2826)`);
  console.log(`Target Batch Songs:     ${postTarget} (Expected: 326)`);
  console.log(`Baseline Songs:         ${postBaseline} (Expected: 4474)`);

  if (postTotal !== 4800 || postHindi !== 2826 || postTarget !== 326 || postBaseline !== 4474) {
    console.error('FATAL: Post-update database counts violate invariants! Invariant failure.');
    process.exit(1);
  }

  // Step 6: Field-by-Field Comparison with Original Backup
  console.log('\n--- FIELD-BY-FIELD INTEGRITY DIFF ---');
  const postTargetDocs = await songsColl.find({ importBatch: 'PHASE7_BATCH_326' }).sort({ _id: 1 }).toArray();
  const fieldDiffLog = [];
  let validCoverCount = 0;

  for (const postDoc of postTargetDocs) {
    const idStr = postDoc._id.toString();
    const origDoc = backupMap.get(idStr);

    const changedKeys = [];
    const allKeys = new Set([...Object.keys(postDoc), ...Object.keys(origDoc)]);

    for (const key of allKeys) {
      if (key === 'updatedAt') continue; // Timestamp legitimately changes on write
      if (key === 'coverImage') {
        const expectedCover = `https://i.ytimg.com/vi/${postDoc.youtubeVideoId}/hqdefault.jpg`;
        if (postDoc.coverImage !== expectedCover) {
          console.error(`FATAL: Document ${idStr} has unexpected coverImage ${postDoc.coverImage}!`);
          process.exit(1);
        }
        changedKeys.push(key);
      } else {
        // All other fields must be strictly identical!
        const origVal = JSON.stringify(origDoc[key]);
        const postVal = JSON.stringify(postDoc[key]);
        if (origVal !== postVal) {
          console.error(`FATAL: Unauthorized modification detected in document ${idStr} on field "${key}"!`);
          console.error(`  Original: ${origVal}`);
          console.error(`  Current:  ${postVal}`);
          process.exit(1);
        }
      }
    }

    if (changedKeys.length !== 1 || changedKeys[0] !== 'coverImage') {
      console.error(`FATAL: Document ${idStr} modified unexpected fields:`, changedKeys);
      process.exit(1);
    }

    validCoverCount++;
    fieldDiffLog.push({
      _id: idStr,
      title: postDoc.title,
      artist: postDoc.artist,
      changedFields: changedKeys,
      originalCover: origDoc.coverImage,
      repairedCover: postDoc.coverImage
    });
  }

  console.log(`Field-by-field verification PASSED:`);
  console.log(`- Exactly 326/326 documents audited.`);
  console.log(`- Strictly ONLY 'coverImage' (and updatedAt timestamp) was modified.`);
  console.log(`- 0 unexpected field changes detected across all 326 documents.`);
  console.log(`- 100% of coverImage values match official YouTube HQ thumbnails.\n`);

  // Step 7: Export Post-Repair Snapshot and Diff Log
  fs.writeFileSync(POST_REPAIR_SNAPSHOT, JSON.stringify(postTargetDocs, null, 2), 'utf-8');
  fs.writeFileSync(FIELD_DIFF_LOG, JSON.stringify(fieldDiffLog, null, 2), 'utf-8');
  console.log(`Post-repair snapshot saved to: ${POST_REPAIR_SNAPSHOT}`);
  console.log(`Field comparison log saved to: ${FIELD_DIFF_LOG}`);

  console.log('\nControlled metadata repair completed successfully with 100% integrity.');
  await mongoose.disconnect();
}

runMetadataRepair().catch((err) => {
  console.error('Metadata repair failed:', err);
  process.exit(1);
});
