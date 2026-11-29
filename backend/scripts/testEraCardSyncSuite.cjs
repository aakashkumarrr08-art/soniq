const http = require('http');
const mongoose = require('mongoose');

function get(path) {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:5001' + path, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, json: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, text: data });
        }
      });
    }).on('error', err => reject(err));
  });
}

async function run() {
  console.log('=== TEST SUITE: ERA CARD COUNT SYNCHRONIZATION AUDIT ===\n');

  // 1. Verify DB connection and baseline
  await mongoose.connect('mongodb://localhost:27017/vasufy');
  const dbTotal = await mongoose.connection.collection('songs').countDocuments();
  const dbHindi = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi' });
  console.log(`[CHECK 1] Database Baseline: Total=${dbTotal}, Hindi=${dbHindi}`);
  if (dbTotal !== 4800 || dbHindi !== 2826) {
    throw new Error(`DB Baseline violated: Expected 4800/2826, got ${dbTotal}/${dbHindi}`);
  }

  // 2. Query each of the 4 era categories via API
  const erasToTest = [
    { id: '2000-2009', expected: 243 },
    { id: '2010-2019', expected: 339 },
    { id: '2020-2026', expected: 309 },
    { id: 'unknown', expected: 1935 }
  ];

  const apiCounts = {};

  for (const { id } of erasToTest) {
    const res = await get(`/api/songs?language=Hindi&era=${id}&limit=1`);
    if (res.status !== 200 || !res.json || !res.json.data || !res.json.data.pagination) {
      throw new Error(`Failed to query API for era=${id}, status: ${res.status}`);
    }
    const total = res.json.data.pagination.total;
    apiCounts[id] = total;
    console.log(`[CHECK 2] API query era="${id}": total = ${total}`);
  }

  // 3. Verify exact expected API counts
  if (apiCounts['2000-2009'] !== 243) throw new Error(`Era 2000-2009 count mismatch: ${apiCounts['2000-2009']} !== 243`);
  if (apiCounts['2010-2019'] !== 339) throw new Error(`Era 2010-2019 count mismatch: ${apiCounts['2010-2019']} !== 339`);
  if (apiCounts['2020-2026'] !== 309) throw new Error(`Era 2020-2026 count mismatch: ${apiCounts['2020-2026']} !== 309`);
  if (apiCounts['unknown'] !== 1935) throw new Error(`Era unknown count mismatch: ${apiCounts['unknown']} !== 1935`);

  console.log('\n[PASS] All 4 era API queries returned expected counts:');
  console.log(`- 2000–2009: ${apiCounts['2000-2009']} tracks`);
  console.log(`- 2010–2019: ${apiCounts['2010-2019']} tracks`);
  console.log(`- 2020–2026: ${apiCounts['2020-2026']} tracks`);
  console.log(`- Historical Core (unknown): ${apiCounts['unknown']} tracks`);

  // 4. Verify sum check
  // 243 + 339 + 309 + 1935 = 2826
  const totalEraSum = apiCounts['2000-2009'] + apiCounts['2010-2019'] + apiCounts['2020-2026'] + apiCounts['unknown'];
  // Query total Hindi songs via live API to cross-validate
  const hindiApiRes = await get('/api/songs?language=Hindi&limit=1');
  const apiHindiTotal = hindiApiRes.json?.data?.pagination?.total;
  console.log(`\n[CHECK 3] Total Hindi sum check: Era Sum=${totalEraSum}, API Hindi Total=${apiHindiTotal}, DB Hindi=${dbHindi}`);
  if (totalEraSum !== 2826 || totalEraSum !== apiHindiTotal || totalEraSum !== dbHindi) {
    throw new Error(`Total era sum does not equal total Hindi catalogue: ${totalEraSum} !== 2826 (API: ${apiHindiTotal}, DB: ${dbHindi})`);
  }

  // 5. Verify pagination and sorting on era=unknown (Historical Core)
  const p1 = await get('/api/songs?language=Hindi&era=unknown&page=1&limit=5');
  const p2 = await get('/api/songs?language=Hindi&era=unknown&page=2&limit=5');
  const ids1 = p1.json.data.songs.map(s => s._id);
  const ids2 = p2.json.data.songs.map(s => s._id);
  const overlap = ids1.filter(id => ids2.includes(id));
  console.log(`[CHECK 4] Historical Core pagination: Page 1 items=${ids1.length}, Page 2 items=${ids2.length}, Overlap=${overlap.length}`);
  if (overlap.length > 0) {
    throw new Error(`Pagination duplicate detected on Historical Core: ${overlap.join(', ')}`);
  }

  // 6. Verify player / playback endpoint compatibility
  const testTrack = p1.json.data.songs[0];
  const playRes = await get(`/api/songs/${testTrack._id}`);
  console.log(`[CHECK 5] Song details verification for "${testTrack.title}": HTTP ${playRes.status}`);
  if (playRes.status !== 200) {
    throw new Error(`Failed to load song details for ${testTrack._id}`);
  }

  // 7. Final DB verification
  const endTotal = await mongoose.connection.collection('songs').countDocuments();
  const endHindi = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi' });
  console.log(`\n[CHECK 6] Final Database Verification: Total=${endTotal}, Hindi=${endHindi}`);
  if (endTotal !== 4800 || endHindi !== 2826) {
    throw new Error(`Database was mutated during test execution! Expected 4800/2826, got ${endTotal}/${endHindi}`);
  }

  await mongoose.disconnect();
  console.log('\n=== ALL TESTS PASSED SUCCESSFULLY (6/6) ===');
}

run().catch(err => {
  console.error('\nTEST SUITE FAILED:', err);
  process.exit(1);
});
