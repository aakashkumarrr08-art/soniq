/**
 * SONIQ — Reviewable Database Image URL Correction Script
 *
 * TARGETS IDENTIFIED:
 * 1. Album "Admin Sessions 2026" (_id: 6b0aa05ca68bec709a4353b6)
 *    Current coverImage : "http://localhost:5001/uploads/coverImage-1795858524653-98333880.jpg"
 *    Proposed Replacement: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=600&q=80"
 *    Description: High-resolution studio recording session console artwork.
 *
 * 2. Artist "Arijit Singh" (_id: 6b0aa05ca68bec709a4353b5)
 *    Current image      : "http://localhost:5001/uploads/coverImage-1795858524653-98333880.jpg"
 *    Proposed Replacement: "/artists/arijit-singh.jpg"
 *    Description: Official deployed static portrait asset (also used across catalogue in mockData).
 *
 * USAGE:
 * - Review / Dry Run (Read-only check):
 *     node scripts/fixAtlasLocalhostImageUrls.cjs --dry-run
 * - Apply (requires explicit user confirmation and --apply flag):
 *     node scripts/fixAtlasLocalhostImageUrls.cjs --apply
 *
 * SAFETY INVARIANTS:
 * - Read-only by default (runs dry-run unless --apply is passed).
 * - Never modifies any collections other than 'albums' and 'artists'.
 * - Never touches songs, users, licensing records, or playback sources.
 * - Redacts connection strings and credentials from all terminal output.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Safely load environment variables from backend/.env if present
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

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

const PROPOSED_CORRECTIONS = {
  album: {
    id: '6b0aa05ca68bec709a4353b6',
    title: 'Admin Sessions 2026',
    field: 'coverImage',
    current: 'http://localhost:5001/uploads/coverImage-1795858524653-98333880.jpg',
    replacement: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=600&q=80',
    description: 'Studio recording console artwork (Unsplash HTTPS CDN)'
  },
  artist: {
    id: '6b0aa05ca68bec709a4353b5',
    name: 'Arijit Singh',
    field: 'image',
    current: 'http://localhost:5001/uploads/coverImage-1795858524653-98333880.jpg',
    replacement: '/artists/arijit-singh.jpg',
    description: 'Official artist portrait asset (deployed static asset)'
  }
};

async function main() {
  const isApply = process.argv.includes('--apply');
  const targetUri = process.env.MONGODB_ATLAS_URI || process.env.ATLAS_TARGET_URI || process.argv[2];

  console.log('='.repeat(70));
  console.log('  SONIQ — Database Image URL Correction Plan');
  console.log(`  Mode: ${isApply ? 'APPLY (Active Mutation)' : 'DRY RUN (Preview Only)'}`);
  console.log('='.repeat(70));
  console.log(`\nTarget MongoDB URI: ${targetUri ? maskUri(targetUri) : '(Not configured)'}`);

  console.log('\nPROPOSED RECORD UPDATES:');
  console.log('-'.repeat(70));
  console.log(`1. Album: "${PROPOSED_CORRECTIONS.album.title}"`);
  console.log(`   ID          : ${PROPOSED_CORRECTIONS.album.id}`);
  console.log(`   Field       : ${PROPOSED_CORRECTIONS.album.field}`);
  console.log(`   Current     : ${PROPOSED_CORRECTIONS.album.current}`);
  console.log(`   Replacement : ${PROPOSED_CORRECTIONS.album.replacement}`);
  console.log(`   Description : ${PROPOSED_CORRECTIONS.album.description}`);

  console.log(`\n2. Artist: "${PROPOSED_CORRECTIONS.artist.name}"`);
  console.log(`   ID          : ${PROPOSED_CORRECTIONS.artist.id}`);
  console.log(`   Field       : ${PROPOSED_CORRECTIONS.artist.field}`);
  console.log(`   Current     : ${PROPOSED_CORRECTIONS.artist.current}`);
  console.log(`   Replacement : ${PROPOSED_CORRECTIONS.artist.replacement}`);
  console.log(`   Description : ${PROPOSED_CORRECTIONS.artist.description}`);
  console.log('-'.repeat(70));

  if (!isApply) {
    console.log('\n[INFO] Dry-run complete. No database records were modified.');
    console.log('[INFO] To execute these updates after human approval, run:');
    console.log('       node scripts/fixAtlasLocalhostImageUrls.cjs --apply\n');
    return;
  }

  if (!targetUri) {
    console.error('\n[ERROR] No target MongoDB URI provided. Cannot apply changes.');
    process.exit(1);
  }

  console.log('\nConnecting to database...');
  const conn = await mongoose.createConnection(targetUri, {
    serverSelectionTimeoutMS: 15000,
  }).asPromise();

  try {
    const db = conn.db;

    // 1. Update Album
    const albumRes = await db.collection('albums').updateOne(
      { _id: new mongoose.Types.ObjectId(PROPOSED_CORRECTIONS.album.id) },
      { $set: { coverImage: PROPOSED_CORRECTIONS.album.replacement } }
    );
    console.log(`✓ Album "${PROPOSED_CORRECTIONS.album.title}" updated (matched: ${albumRes.matchedCount}, modified: ${albumRes.modifiedCount})`);

    // 2. Update Artist
    const artistRes = await db.collection('artists').updateOne(
      { _id: new mongoose.Types.ObjectId(PROPOSED_CORRECTIONS.artist.id) },
      { $set: { image: PROPOSED_CORRECTIONS.artist.replacement } }
    );
    console.log(`✓ Artist "${PROPOSED_CORRECTIONS.artist.name}" updated (matched: ${artistRes.matchedCount}, modified: ${artistRes.modifiedCount})`);

    console.log('\n🎉 Successfully updated database records.');
  } finally {
    await conn.close();
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error('\n[ERROR]', err.message);
    process.exit(1);
  });
}

module.exports = { PROPOSED_CORRECTIONS };
