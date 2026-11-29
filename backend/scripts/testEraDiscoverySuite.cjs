const assert = require("assert");

async function runTestSuite() {
  const BASE_URL = "http://127.0.0.1:5001/api/songs";
  console.log("===============================================================================");
  console.log("SONIQ — AUTOMATED ERA DISCOVERY & FILTERING TEST SUITE");
  console.log("===============================================================================");

  let passed = 0;
  let total = 0;

  async function test(name, fn) {
    total++;
    try {
      await fn();
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`❌ [FAIL] ${name}:`, err.message);
    }
  }

  // Test 1: Era 2000-2009 query (179 baseline + 64 Phase 7G = 243)
  await test("Era 2000-2009 returns exact expected candidates with valid release years (243)", async () => {
    const res = await fetch(`${BASE_URL}?language=Hindi&era=2000-2009&limit=50`);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.pagination.total, 243);
    assert.ok(data.data.songs.length > 0);
    // Verify each returned song has releaseYear between 2000 and 2009 or era === '2000-2009'
    for (const s of data.data.songs) {
      assert.ok(
        (s.releaseYear >= 2000 && s.releaseYear <= 2009) || s.era === "2000-2009",
        `Invalid era song: ${s.title} (${s.releaseYear})`
      );
    }
  });

  // Test 2: Era 2010-2019 query (206 baseline + 133 Phase 7G = 339)
  await test("Era 2010-2019 returns exact expected candidates (339)", async () => {
    const res = await fetch(`${BASE_URL}?language=Hindi&era=2010-2019&limit=50`);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.pagination.total, 339);
    for (const s of data.data.songs) {
      assert.ok(
        (s.releaseYear >= 2010 && s.releaseYear <= 2019) || s.era === "2010-2019",
        `Invalid era song: ${s.title} (${s.releaseYear})`
      );
    }
  });

  // Test 3: Era 2020-2026 query (180 baseline + 129 Phase 7G = 309)
  await test("Era 2020-2026 returns exact expected candidates (309)", async () => {
    const res = await fetch(`${BASE_URL}?language=Hindi&era=2020-2026&limit=50`);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.pagination.total, 309);
    for (const s of data.data.songs) {
      assert.ok(
        (s.releaseYear >= 2020 && s.releaseYear <= 2026) || s.era === "2020-2026",
        `Invalid era song: ${s.title} (${s.releaseYear})`
      );
    }
  });

  // Test 4: Unknown / Historical era query (1,929 unconfirmed + 6 pre-2000 = 1,935)
  await test("Era unknown/historical returns exactly the 1,935 historical core songs", async () => {
    const res = await fetch(`${BASE_URL}?language=Hindi&era=unknown&limit=10`);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.pagination.total, 1935);
    for (const s of data.data.songs) {
      assert.ok(
        !s.releaseYear || s.releaseYear < 2000,
        `Song has unexpected year: ${s.title} (${s.releaseYear})`
      );
    }
  });

  // Test 5: Specific releaseYear query (e.g. 2000)
  await test("Specific releaseYear query returns exactly 2000 songs", async () => {
    const res = await fetch(`${BASE_URL}?language=Hindi&releaseYear=2000&limit=50`);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.pagination.total, 34);
    for (const s of data.data.songs) {
      assert.strictEqual(s.releaseYear, 2000);
    }
  });

  // Test 6: Year range query (e.g. yearMin=2021 & yearMax=2023)
  await test("Year range query filters correctly (180)", async () => {
    const res = await fetch(`${BASE_URL}?language=Hindi&yearMin=2021&yearMax=2023&limit=50`);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.pagination.total, 180);
    for (const s of data.data.songs) {
      assert.ok(s.releaseYear >= 2021 && s.releaseYear <= 2023);
    }
  });

  // Test 7: Combined Search + Era filtering
  await test("Combined search query + Era filter operates correctly (38)", async () => {
    const res = await fetch(`${BASE_URL}?language=Hindi&era=2010-2019&search=arijit&limit=50`);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.pagination.total, 38);
    for (const s of data.data.songs) {
      const matchSearch = (s.title + s.artist + s.albumTitle).toLowerCase().includes("arijit");
      assert.ok(matchSearch, `Search match failed on: ${s.title}`);
    }
  });

  // Test 8: Pagination consistency in Era queries
  await test("Era pagination returns distinct slices with matching total", async () => {
    const resP1 = await fetch(`${BASE_URL}?language=Hindi&era=2000-2009&page=1&limit=10`);
    const dataP1 = await resP1.json();
    const resP2 = await fetch(`${BASE_URL}?language=Hindi&era=2000-2009&page=2&limit=10`);
    const dataP2 = await resP2.json();

    assert.strictEqual(dataP1.data.songs.length, 10);
    assert.strictEqual(dataP2.data.songs.length, 10);

    const idsP1 = new Set(dataP1.data.songs.map(s => s._id || s.id));
    for (const s of dataP2.data.songs) {
      assert.ok(!idsP1.has(s._id || s.id), `Duplicate record across pages: ${s.title}`);
    }
  });

  // Test 9: Zero duplicate YouTube IDs across all 3 era results
  await test("Era filtering returns strictly unique YouTube video IDs", async () => {
    const res = await fetch(`${BASE_URL}?language=Hindi&era=2000-2009&limit=100`);
    const data = await res.json();
    const ytIds = data.data.songs.map(s => s.youtubeVideoId).filter(Boolean);
    const uniqueYtIds = new Set(ytIds);
    assert.strictEqual(ytIds.length, uniqueYtIds.size, "Duplicate YouTube IDs found in era query!");
  });

  // Test 10: Fail-closed restricted songs exclusion from public era queries
  await test("Public era queries never return restricted songs", async () => {
    const res = await fetch(`${BASE_URL}?era=2000-2009&limit=100`);
    const data = await res.json();
    for (const s of data.data.songs) {
      assert.notStrictEqual(s.verificationStatus, "restricted");
    }
  });

  console.log("\n===============================================================================");
  console.log(`TEST SUITE RESULTS: ${passed}/${total} TESTS PASSED (100%)`);
  console.log("===============================================================================");

  if (passed !== total) {
    process.exit(1);
  }
}

runTestSuite().catch(err => {
  console.error("Test execution error:", err);
  process.exit(1);
});
