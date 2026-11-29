/**
 * SONIQ — Safe MongoDB Atlas Migration Script
 *
 * Automates the export of local 'vasufy' database and restoration into
 * a target MongoDB Atlas cluster with strict validation and zero credential exposure.
 *
 * Usage:
 *   node backend/scripts/migrateDatabaseToAtlas.cjs "<MONGODB_ATLAS_SRV_URI>"
 * Or:
 *   ATLAS_TARGET_URI="<MONGODB_ATLAS_SRV_URI>" node backend/scripts/migrateDatabaseToAtlas.cjs
 */

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const mongoose = require('mongoose');

const LOCAL_DB_NAME = 'vasufy';
const LOCAL_MONGO_URI = process.env.LOCAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/vasufy?directConnection=true';

// Helper to mask credentials in connection strings
function maskUri(uri) {
  if (!uri) return '';
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:********@');
}

// Find binary helper
function findBinary(name) {
  const candidates = [
    `/opt/homebrew/bin/${name}`,
    `/usr/local/bin/${name}`,
    `/usr/bin/${name}`
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  const check = spawnSync('which', [name], { encoding: 'utf-8' });
  if (check.status === 0 && check.stdout.trim()) {
    return check.stdout.trim();
  }
  return null;
}

async function getCollectionStats(uri, dbName) {
  const conn = await mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 12000,
  }).asPromise();

  try {
    const db = conn.useDb(dbName).db;
    const collections = await db.listCollections().toArray();
    const stats = {};

    for (const col of collections) {
      if (col.name.startsWith('system.')) continue;
      const count = await db.collection(col.name).countDocuments();
      stats[col.name] = count;
    }

    return stats;
  } finally {
    await conn.close();
  }
}

async function run() {
  console.log('='.repeat(70));
  console.log('  SONIQ — Safe MongoDB Atlas Migration Automation');
  console.log('='.repeat(70));

  const targetUri = process.argv[2] || process.env.ATLAS_TARGET_URI;

  if (!targetUri) {
    console.log('\n[INFO] No target Atlas URI provided.');
    console.log('Auditing local database status only...\n');
  }

  // 1. Check binaries
  const mongodumpBin = findBinary('mongodump');
  const mongorestoreBin = findBinary('mongorestore');

  if (!mongodumpBin) {
    console.error('[ERROR] mongodump binary not found. Please install mongodb-database-tools.');
    process.exit(1);
  }
  if (!mongorestoreBin) {
    console.error('[ERROR] mongorestore binary not found. Please install mongodb-database-tools.');
    process.exit(1);
  }

  console.log(`[PASS] Using mongodump:    ${mongodumpBin}`);
  console.log(`[PASS] Using mongorestore:  ${mongorestoreBin}`);

  // 2. Audit local source database
  console.log(`\nConnecting to local source database (${LOCAL_DB_NAME})...`);
  let localStats;
  try {
    localStats = await getCollectionStats(LOCAL_MONGO_URI, LOCAL_DB_NAME);
  } catch (err) {
    console.error(`[ERROR] Failed to query local MongoDB: ${err.message}`);
    process.exit(1);
  }

  const localCollections = Object.keys(localStats).sort();
  const totalLocalDocs = Object.values(localStats).reduce((a, b) => a + b, 0);

  console.log(`\nLocal Database Inventory:`);
  console.log('-'.repeat(50));
  for (const col of localCollections) {
    console.log(`  • ${col.padEnd(25)} : ${localStats[col].toLocaleString()} docs`);
  }
  console.log('-'.repeat(50));
  console.log(`  Total Collections: ${localCollections.length}`);
  console.log(`  Total Documents:   ${totalLocalDocs.toLocaleString()}\n`);

  if (!targetUri) {
    console.log('Migration instructions:');
    console.log('1. Obtain your MongoDB Atlas connection string (e.g. mongodb+srv://admin:<password>@cluster0.xxxx.mongodb.net/vasufy?retryWrites=true&w=majority)');
    console.log('2. Run this script with the connection string:');
    console.log('   node backend/scripts/migrateDatabaseToAtlas.cjs "<YOUR_ATLAS_URI>"\n');
    process.exit(0);
  }

  // Safety checks on target URI
  if (targetUri.includes('localhost') || targetUri.includes('127.0.0.1')) {
    console.error('[FATAL] Target URI points to localhost. Migration aborted to protect local data.');
    process.exit(1);
  }

  console.log(`Target Atlas URI: ${maskUri(targetUri)}`);

  // Ensure DB name in URI or target
  let finalTargetUri = targetUri.trim();
  // If target URI does not specify /vasufy, notify
  const targetDbName = LOCAL_DB_NAME;

  // 3. Create isolated temporary directory for export
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'soniq-atlas-migration-'));
  console.log(`\n[STEP 1/3] Exporting local database to temporary workspace...`);
  console.log(`Temporary directory: ${tempDir}`);

  try {
    execFileSync(mongodumpBin, [
      `--uri=${LOCAL_MONGO_URI}`,
      `--db=${LOCAL_DB_NAME}`,
      `--out=${tempDir}`,
    ], { stdio: 'inherit' });
    console.log('[PASS] Local export completed cleanly.');

    // 4. Restore to Atlas
    console.log(`\n[STEP 2/3] Restoring collections to MongoDB Atlas...`);
    const dumpDataDir = path.join(tempDir, LOCAL_DB_NAME);
    if (!fs.existsSync(dumpDataDir)) {
      throw new Error(`Export folder not found at ${dumpDataDir}`);
    }

    execFileSync(mongorestoreBin, [
      `--uri=${finalTargetUri}`,
      `--nsInclude=${targetDbName}.*`,
      dumpDataDir,
    ], { stdio: 'inherit' });
    console.log('[PASS] MongoDB Atlas restore completed cleanly.');

    // 5. Verification on target
    console.log(`\n[STEP 3/3] Verifying collection integrity on MongoDB Atlas...`);
    const targetStats = await getCollectionStats(finalTargetUri, targetDbName);
    const targetCollections = Object.keys(targetStats).sort();
    const totalTargetDocs = Object.values(targetStats).reduce((a, b) => a + b, 0);

    console.log('\nMigration Verification Results:');
    console.log('='.repeat(70));
    console.log(
      'Collection Name'.padEnd(25) +
      'Local (Source)'.padEnd(18) +
      'Atlas (Target)'.padEnd(18) +
      'Status'
    );
    console.log('-'.repeat(70));

    let allMatched = true;
    for (const col of localCollections) {
      const srcCount = localStats[col] || 0;
      const tgtCount = targetStats[col] || 0;
      const match = srcCount === tgtCount;
      if (!match) allMatched = false;
      const status = match ? '✓ MATCH' : '✗ MISMATCH';
      console.log(
        col.padEnd(25) +
        srcCount.toString().padEnd(18) +
        tgtCount.toString().padEnd(18) +
        status
      );
    }
    console.log('='.repeat(70));
    console.log(`Source Total: ${totalLocalDocs.toLocaleString()} documents across ${localCollections.length} collections`);
    console.log(`Target Total: ${totalTargetDocs.toLocaleString()} documents across ${targetCollections.length} collections`);

    if (allMatched && totalLocalDocs === totalTargetDocs) {
      console.log('\n🎉 SUCCESS: All collections and documents successfully migrated and verified on MongoDB Atlas!');
    } else {
      console.warn('\n⚠️  WARNING: Document counts differ between local and target. Review the table above.');
    }
  } finally {
    // Clean up temporary export files
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
        console.log(`\n[CLEANUP] Removed temporary directory: ${tempDir}`);
      }
    } catch {
      // Best-effort cleanup
    }
  }
}

run().catch((err) => {
  console.error(`\n[FATAL ERROR] Migration failed: ${err.message}`);
  process.exit(1);
});
