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
const dotenv = require('dotenv');

// Safely load environment variables from backend/.env if it exists
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const LOCAL_DB_NAME = 'vasufy';
const LOCAL_MONGO_URI = process.env.LOCAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/vasufy?directConnection=true';

// Helper to mask credentials in connection strings
function maskUri(uri) {
  if (!uri) return '';
  try {
    const parsed = new URL(uri);
    if (parsed.password) {
      parsed.password = '********';
    }
    return parsed.toString();
  } catch {
    return uri.replace(/(\/\/[^:]+:)([^@]+)@([^/?]+)/, '$1********@$3');
  }
}

function normalizeMongoUri(rawUri, targetDb = LOCAL_DB_NAME) {
  if (!rawUri || !rawUri.trim()) return '';
  const trimmed = rawUri.trim();
  try {
    const parsed = new URL(trimmed);
    const pathname = (parsed.pathname || '').trim();
    if (!pathname || pathname === '/' || pathname.toLowerCase() === '/test') {
      parsed.pathname = '/' + targetDb;
    }
    return parsed.toString();
  } catch {
    if (!trimmed.includes(`/${targetDb}`)) {
      return trimmed.replace(/\/(\?|$)/, `/${targetDb}$1`);
    }
    return trimmed;
  }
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
    serverSelectionTimeoutMS: 15000,
  }).asPromise();

  try {
    const db = conn.useDb(dbName).db;
    const collections = await db.listCollections().toArray();
    const stats = {};

    for (const col of collections) {
      if (col.name.startsWith('system.')) continue;
      const count = await db.collection(col.name).countDocuments();
      let indexCount = 0;
      try {
        const indexes = await db.collection(col.name).indexes();
        indexCount = indexes.length;
      } catch {
        indexCount = 1;
      }
      stats[col.name] = { count, indexCount };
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

  const targetUri = process.argv[2] || process.env.MONGODB_ATLAS_URI || process.env.ATLAS_TARGET_URI;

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
  const totalLocalDocs = Object.values(localStats).reduce((a, b) => a + b.count, 0);

  console.log(`\nLocal Database Inventory:`);
  console.log('-'.repeat(55));
  for (const col of localCollections) {
    const s = localStats[col];
    console.log(`  • ${col.padEnd(22)} : ${s.count.toLocaleString().padStart(6)} docs (${s.indexCount} indexes)`);
  }
  console.log('-'.repeat(55));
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
  const targetDbName = LOCAL_DB_NAME;
  let finalTargetUri = normalizeMongoUri(targetUri.trim(), targetDbName);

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
    const totalTargetDocs = Object.values(targetStats).reduce((a, b) => a + b.count, 0);

    console.log('\nMigration Verification Results:');
    console.log('='.repeat(80));
    console.log(
      'Collection Name'.padEnd(22) +
      'Local Docs'.padEnd(14) +
      'Atlas Docs'.padEnd(14) +
      'Indexes (Src/Tgt)'.padEnd(20) +
      'Status'
    );
    console.log('-'.repeat(80));

    let allMatched = true;
    for (const col of localCollections) {
      const src = localStats[col] || { count: 0, indexCount: 0 };
      const tgt = targetStats[col] || { count: 0, indexCount: 0 };
      const countMatch = src.count === tgt.count;
      const indexMatch = src.indexCount === tgt.indexCount;
      if (!countMatch || !indexMatch) allMatched = false;
      const status = (countMatch && indexMatch) ? '✓ MATCH' : '✗ MISMATCH';
      const indexStr = `${src.indexCount} / ${tgt.indexCount}`;
      console.log(
        col.padEnd(22) +
        src.count.toString().padEnd(14) +
        tgt.count.toString().padEnd(14) +
        indexStr.padEnd(20) +
        status
      );
    }
    console.log('='.repeat(80));
    console.log(`Source Total: ${totalLocalDocs.toLocaleString()} documents across ${localCollections.length} collections`);
    console.log(`Target Total: ${totalTargetDocs.toLocaleString()} documents across ${targetCollections.length} collections`);

    if (allMatched && totalLocalDocs === totalTargetDocs) {
      console.log('\n🎉 SUCCESS: All collections, documents, and indexes successfully migrated and verified on MongoDB Atlas!');
    } else {
      console.warn('\n⚠️  WARNING: Discrepancies detected between local and target. Review the table above.');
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
