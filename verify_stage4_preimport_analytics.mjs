import { createRequire } from "module";
let dotenv, mongoose;
try {
  dotenv = (await import("dotenv")).default;
} catch {
  dotenv = (await import("./backend/node_modules/dotenv/lib/main.js")).default;
}
dotenv.config({ path: "./backend/.env" });
try {
  mongoose = (await import("mongoose")).default;
} catch {
  mongoose = (await import("./backend/node_modules/mongoose/index.js")).default;
}

const BASE_URL = "http://localhost:5001";
const MONGO_URI = "mongodb://127.0.0.1:27017/vasufy";

async function runStage4Tests() {
  console.log("============================================================================");
  console.log("  VASUFY STAGE 4.0: PRE-IMPORT ANALYTICS REALIGNMENT VERIFICATION SUITE     ");
  console.log("============================================================================\n");

  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  const results = { passed: 0, failed: 0, checks: [] };

  function record(name, pass, details = "") {
    if (pass) {
      results.passed++;
      console.log(`  ✓ PASS: ${name}`);
    } else {
      results.failed++;
      console.error(`  ✗ FAIL: ${name} ${details ? `(${details})` : ""}`);
    }
    results.checks.push({ name, pass, details });
  }

  // --- 1. TRENDING API REALIGNMENT ---
  console.log("--- 1. Testing GET /api/songs/trending ---");
  const trendingRes = await fetch(`${BASE_URL}/api/songs/trending`);
  const trendingData = await trendingRes.json();
  const trendingSongs = trendingData.data?.songs || [];

  record("1.1 GET /api/songs/trending returns HTTP 200 with songs array", trendingRes.status === 200 && Array.isArray(trendingSongs));
  record("1.2 Trending list is populated with eligible catalogue tracks", trendingSongs.length > 0, `Found ${trendingSongs.length} tracks`);

  // Verify sorting strictly by realPlays descending
  let isSortedByRealPlays = true;
  for (let i = 0; i < trendingSongs.length - 1; i++) {
    const current = trendingSongs[i].realPlays ?? 0;
    const next = trendingSongs[i + 1].realPlays ?? 0;
    if (current < next) {
      isSortedByRealPlays = false;
      console.error(`Trending sort violation at index ${i}: current realPlays=${current}, next realPlays=${next}`);
    }
  }
  record("1.3 Trending tracks are sorted strictly by realPlays descending", isSortedByRealPlays);

  // Verify only verified and playbackPermitted tracks appear
  const allTrendingVerified = trendingSongs.every(
    (s) => s.verificationStatus === "verified" && s.playbackPermitted === true
  );
  record("1.4 Trending list strictly includes ONLY tracks where verificationStatus='verified' and playbackPermitted=true", allTrendingVerified);

  // Verify demo tracks with millions of demo plays are excluded
  const demoTitles = ["Golden Hour Glow", "Electric Velvet", "Midnight Mirage", "Rebel Horizon", "Raindrops on Shinjuku"];
  const hasDemoTracksInTrending = trendingSongs.some((s) => demoTitles.includes(s.title));
  record("1.5 Seeded demo tracks with high demoPlays (e.g., 3.8M plays) are completely excluded from public trending", !hasDemoTracksInTrending);

  // --- 2. POPULAR CATALOGUE SORTING ---
  console.log("\n--- 2. Testing Catalogue Popular & Trending Sorting Options ---");

  // 2.1 sort=popular
  const popularRes = await fetch(`${BASE_URL}/api/songs?sort=popular&limit=23`);
  const popularData = await popularRes.json();
  const popularSongs = popularData.data?.songs || [];

  let isPopularSorted = true;
  for (let i = 0; i < popularSongs.length - 1; i++) {
    const current = popularSongs[i].realPlays ?? 0;
    const next = popularSongs[i + 1].realPlays ?? 0;
    if (current < next) {
      isPopularSorted = false;
    }
  }
  record("2.1 GET /api/songs?sort=popular sorts catalogue by realPlays descending", popularRes.status === 200 && isPopularSorted);

  // 2.2 sort=trending
  const sortTrendingRes = await fetch(`${BASE_URL}/api/songs?sort=trending&limit=23`);
  const sortTrendingData = await sortTrendingRes.json();
  const sortTrendingSongs = sortTrendingData.data?.songs || [];

  let isSortTrendingSorted = true;
  for (let i = 0; i < sortTrendingSongs.length - 1; i++) {
    const current = sortTrendingSongs[i].realPlays ?? 0;
    const next = sortTrendingSongs[i + 1].realPlays ?? 0;
    if (current < next) {
      isSortTrendingSorted = false;
    }
  }
  record("2.2 GET /api/songs?sort=trending sorts catalogue by realPlays descending", sortTrendingRes.status === 200 && isSortTrendingSorted);

  // 2.3 sort=plays
  const sortPlaysRes = await fetch(`${BASE_URL}/api/songs?sort=plays&limit=23`);
  const sortPlaysData = await sortPlaysRes.json();
  const sortPlaysSongs = sortPlaysData.data?.songs || [];

  let isSortPlaysSorted = true;
  for (let i = 0; i < sortPlaysSongs.length - 1; i++) {
    const current = sortPlaysSongs[i].realPlays ?? 0;
    const next = sortPlaysSongs[i + 1].realPlays ?? 0;
    if (current < next) {
      isSortPlaysSorted = false;
    }
  }
  record("2.3 GET /api/songs?sort=plays sorts catalogue by realPlays descending (demoPlays excluded from ranking)", sortPlaysRes.status === 200 && isSortPlaysSorted);

  // --- 3. ARTIST POPULAR TRACKS ---
  console.log("\n--- 3. Testing Artist Popular Tracks & Verification Status ---");

  // Check curated platform artist (Neon Horizon)
  const neonRes = await fetch(`${BASE_URL}/api/artists/artist-Neon%20Horizon`);
  const neonData = await neonRes.json();
  const neonArtist = neonData.data?.artist;
  const neonTracks = neonData.data?.tracks || [];

  record("3.1 Curated artist Neon Horizon retains verified=true badge", neonArtist?.verified === true);

  // Check sorting of artist's tracks by realPlays
  let isArtistTracksSorted = true;
  for (let i = 0; i < neonTracks.length - 1; i++) {
    const current = neonTracks[i].realPlays ?? 0;
    const next = neonTracks[i + 1].realPlays ?? 0;
    if (current < next) {
      isArtistTracksSorted = false;
    }
  }
  record("3.2 Artist popular tracks are sorted strictly by realPlays descending", isArtistTracksSorted);

  // Check dynamic catalogue artist (Zeropage)
  const zeroRes = await fetch(`${BASE_URL}/api/artists/artist-Zeropage`);
  const zeroData = await zeroRes.json();
  const zeroArtist = zeroData.data?.artist;

  record(
    "3.3 Unverified imported/catalogue artist (Zeropage) receives verified=false badge",
    zeroArtist && zeroArtist.verified === false
  );

  // --- 4. EXISTING SEARCH, PAGINATION & FILTERS ---
  console.log("\n--- 4. Testing Search, Pagination & Filters Compatibility ---");

  // Pagination
  const p1Res = await fetch(`${BASE_URL}/api/songs?page=1&limit=5`);
  const p1Data = await p1Res.json();
  const pagination = p1Data.data?.pagination;
  record(
    "4.1 Pagination works without regression (page=1, limit=5, total=23, pages=5)",
    p1Data.data?.songs?.length === 5 && pagination?.total === 23 && pagination?.pages === 5
  );

  // Genre filtering
  const genreRes = await fetch(`${BASE_URL}/api/songs?genre=Electronic`);
  const genreData = await genreRes.json();
  const allElectronic = genreData.data?.songs?.every((s) => s.genre?.toLowerCase() === "electronic");
  record("4.2 Genre filtering accurately filters songs by genre", genreRes.status === 200 && allElectronic);

  // Language filtering
  const langRes = await fetch(`${BASE_URL}/api/songs?language=English`);
  const langData = await langRes.json();
  const allEnglish = langData.data?.songs?.every((s) => s.language?.toLowerCase() === "english");
  record("4.3 Language filtering accurately filters songs by language", langRes.status === 200 && allEnglish);

  // Search catalog
  const searchRes = await fetch(`${BASE_URL}/api/songs/search?q=Zeropage`);
  const searchData = await searchRes.json();
  const searchHasZeropage = searchData.data?.songs?.some((s) => s.artist.toLowerCase().includes("zeropage"));
  record("4.4 Search catalogue returns matching verified songs", searchRes.status === 200 && searchHasZeropage);

  // --- 5. ANALYTICS INTEGRITY & DATA PRESERVATION ---
  console.log("\n--- 5. Analytics Invariants & Data Preservation ---");

  const allDbSongs = await db.collection("songs").find({}).toArray();
  const userCount = await db.collection("users").countDocuments();
  const playlistCount = await db.collection("playlists").countDocuments();

  record(`5.1 Baseline songs count preserved (expected: 23, found: ${allDbSongs.length})`, allDbSongs.length === 23);
  record(`5.2 Baseline users count preserved (expected: 7, found: ${userCount})`, userCount === 7);
  record(`5.3 Baseline playlists count preserved (expected: 10, found: ${playlistCount})`, playlistCount === 10);

  // Verify plays = realPlays + demoPlays for every song
  const allInvariantsValid = allDbSongs.every((s) => {
    const plays = s.plays ?? 0;
    const real = s.realPlays ?? 0;
    const demo = s.demoPlays ?? 0;
    return plays === real + demo;
  });
  record("5.4 Mathematical invariant (plays = realPlays + demoPlays) holds across all 23 songs", allInvariantsValid);

  // Aggregated totals check
  const totalsAgg = await db.collection("songs").aggregate([
    {
      $group: {
        _id: null,
        totalPlays: { $sum: "$plays" },
        realPlays: { $sum: "$realPlays" },
        demoPlays: { $sum: "$demoPlays" },
      },
    },
  ]).toArray();
  const dbTotals = totalsAgg[0];

  record(
    `5.5 Aggregate totals match invariant: totalPlays (${dbTotals.totalPlays}) === realPlays (${dbTotals.realPlays}) + demoPlays (${dbTotals.demoPlays})`,
    dbTotals.totalPlays === dbTotals.realPlays + dbTotals.demoPlays
  );

  // Licensing categorization
  const verifiedCount = await db.collection("songs").countDocuments({ verificationStatus: "verified" });
  const pendingCount = await db.collection("songs").countDocuments({ verificationStatus: "pending" });
  const restrictedCount = await db.collection("songs").countDocuments({ verificationStatus: "restricted" });

  record(
    `5.6 Exact licensing categorization preserved (3 verified, 15 pending, 5 restricted)`,
    verifiedCount === 3 && pendingCount === 15 && restrictedCount === 5
  );

  // Zero public stream leaks
  let noStreamLeaks = true;
  const nonVerified = allDbSongs.filter((s) => s.verificationStatus !== "verified");
  for (const s of nonVerified) {
    const pubRes = await fetch(`${BASE_URL}/api/songs/${s._id}`);
    const pubData = await pubRes.json();
    if (pubData.data?.song?.streamUrl && pubData.data?.song?.streamUrl !== "") {
      noStreamLeaks = false;
    }
  }
  record("5.7 Zero public stream leaks on all pending and restricted tracks", noStreamLeaks);

  console.log("\n======================== STAGE 4.0 SUMMARY ========================");
  console.log(`Passed: ${results.passed} / ${results.passed + results.failed}`);
  console.log(`Failed: ${results.failed}`);

  await mongoose.disconnect();

  if (results.failed > 0) {
    process.exit(1);
  }
}

runStage4Tests().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
