import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";

const BASE_URL = "http://localhost:5001";
const MONGO_URI = "mongodb://127.0.0.1:27017/vasufy";

async function runListenerTests() {
  console.log("============================================================================");
  console.log("  VASUFY: ARTIST MONTHLY LISTENERS METRIC CORRECTION VERIFICATION SUITE     ");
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

  // Record initial database counts for baseline preservation
  const initialSongCount = await db.collection("songs").countDocuments();
  const initialUserCount = await db.collection("users").countDocuments();
  const initialPlaylistCount = await db.collection("playlists").countDocuments();
  const initialRecentCount = await db.collection("recentlyplayeds").countDocuments();

  const probeTrack = await db.collection("songs").findOne({ artist: "Zeropage" });
  if (!probeTrack) {
    throw new Error("Could not find catalogue track for artist Zeropage");
  }

  const probeInitialRealPlays = probeTrack.realPlays;
  const probeInitialDemoPlays = probeTrack.demoPlays;
  const probeInitialPlays = probeTrack.plays;

  // Track probe ObjectIds for cleanup
  const probeUserIds = [];
  const probeRecentIds = [];

  try {
    // --- 1. BASELINE METRIC CHECK FOR DYNAMIC & CURATED ARTISTS ---
    console.log("--- 1. Testing Baseline Artist Profile Responses ---");

    // 1.1 Curated artist check (Neon Horizon)
    const neonRes = await fetch(`${BASE_URL}/api/artists/artist-Neon%20Horizon`);
    const neonData = await neonRes.json();
    const neonArtist = neonData.data?.artist;

    record("1.1 Curated artist (Neon Horizon) response matches API contract", neonRes.status === 200 && neonArtist?.name === "Neon Horizon");
    record("1.2 Curated artist retains verified=true badge", neonArtist?.verified === true);
    record("1.3 Curated artist retains original curated monthlyListeners count (3,405,120)", neonArtist?.monthlyListeners === 3405120);

    // 1.2 Dynamic catalogue artist baseline (Zeropage)
    const zeroResInitial = await fetch(`${BASE_URL}/api/artists/artist-Zeropage`);
    const zeroDataInitial = await zeroResInitial.json();
    const zeroArtistInitial = zeroDataInitial.data?.artist;

    record("1.4 Dynamic artist (Zeropage) response matches API contract", zeroResInitial.status === 200 && zeroArtistInitial?.name === "Zeropage");
    record("1.5 Dynamic artist preserves verified=false badge", zeroArtistInitial?.verified === false);
    record("1.6 Dynamic artist monthlyListeners is a Number and not fabricated from realPlays * 12 + 150", 
      typeof zeroArtistInitial?.monthlyListeners === "number" && 
      zeroArtistInitial?.monthlyListeners !== (probeInitialRealPlays * 12 + 150 + 200)
    );

    // Current baseline listeners for Zeropage based on existing RecentlyPlayed
    const baselineZeropageListeners = zeroArtistInitial?.monthlyListeners || 0;

    // --- 2. REPEATED PLAYS BY THE SAME USER ---
    console.log("\n--- 2. Testing Repeated Plays by the Same User (Deduplication) ---");
    const testUser1Id = new mongoose.Types.ObjectId();
    probeUserIds.push(testUser1Id);

    // Insert 5 playback records for testUser1 playing Zeropage tracks within last 5 days
    for (let i = 0; i < 5; i++) {
      const recentId = new mongoose.Types.ObjectId();
      probeRecentIds.push(recentId);
      await db.collection("recentlyplayeds").insertOne({
        _id: recentId,
        user: testUser1Id,
        song: probeTrack._id,
        playedAt: new Date(Date.now() - (i + 1) * 24 * 60 * 60 * 1000), // 1 to 5 days ago
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    const zeroResUser1 = await fetch(`${BASE_URL}/api/artists/artist-Zeropage`);
    const zeroDataUser1 = await zeroResUser1.json();
    const zeroArtistUser1 = zeroDataUser1.data?.artist;

    record(
      `2.1 5 repeated plays by the same user count as exactly 1 additional monthly listener (expected: ${baselineZeropageListeners + 1}, found: ${zeroArtistUser1?.monthlyListeners})`,
      zeroArtistUser1?.monthlyListeners === baselineZeropageListeners + 1
    );

    // --- 3. MULTIPLE DISTINCT USERS ---
    console.log("\n--- 3. Testing Multiple Distinct Users ---");
    const testUser2Id = new mongoose.Types.ObjectId();
    const testUser3Id = new mongoose.Types.ObjectId();
    probeUserIds.push(testUser2Id, testUser3Id);

    // Add 3 plays for User 2 (2 days ago)
    for (let i = 0; i < 3; i++) {
      const recentId = new mongoose.Types.ObjectId();
      probeRecentIds.push(recentId);
      await db.collection("recentlyplayeds").insertOne({
        _id: recentId,
        user: testUser2Id,
        song: probeTrack._id,
        playedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Add 1 play for User 3 (10 days ago)
    const recentIdUser3 = new mongoose.Types.ObjectId();
    probeRecentIds.push(recentIdUser3);
    await db.collection("recentlyplayeds").insertOne({
      _id: recentIdUser3,
      user: testUser3Id,
      song: probeTrack._id,
      playedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const zeroResMultiUsers = await fetch(`${BASE_URL}/api/artists/artist-Zeropage`);
    const zeroDataMultiUsers = await zeroResMultiUsers.json();
    const zeroArtistMultiUsers = zeroDataMultiUsers.data?.artist;

    record(
      `3.1 Multiple distinct users correctly increment monthlyListeners (expected: ${baselineZeropageListeners + 3}, found: ${zeroArtistMultiUsers?.monthlyListeners})`,
      zeroArtistMultiUsers?.monthlyListeners === baselineZeropageListeners + 3
    );

    // --- 4. RECORDS OUTSIDE THE 30-DAY WINDOW ---
    console.log("\n--- 4. Testing Records Outside the 30-Day Window (Expired Plays) ---");
    const testUserExpired1 = new mongoose.Types.ObjectId();
    const testUserExpired2 = new mongoose.Types.ObjectId();
    probeUserIds.push(testUserExpired1, testUserExpired2);

    // Playback 31 days ago
    const recentExpired1 = new mongoose.Types.ObjectId();
    probeRecentIds.push(recentExpired1);
    await db.collection("recentlyplayeds").insertOne({
      _id: recentExpired1,
      user: testUserExpired1,
      song: probeTrack._id,
      playedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Playback 90 days ago
    const recentExpired2 = new mongoose.Types.ObjectId();
    probeRecentIds.push(recentExpired2);
    await db.collection("recentlyplayeds").insertOne({
      _id: recentExpired2,
      user: testUserExpired2,
      song: probeTrack._id,
      playedAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const zeroResExpired = await fetch(`${BASE_URL}/api/artists/artist-Zeropage`);
    const zeroDataExpired = await zeroResExpired.json();
    const zeroArtistExpired = zeroDataExpired.data?.artist;

    record(
      `4.1 Plays older than 30 days are strictly excluded (expected: ${baselineZeropageListeners + 3}, found: ${zeroArtistExpired?.monthlyListeners})`,
      zeroArtistExpired?.monthlyListeners === baselineZeropageListeners + 3
    );

    // --- 5. INVALID OR MISSING DATE RECORDS ---
    console.log("\n--- 5. Testing Missing or Invalid Date Handling ---");
    const testUserInvalidDate = new mongoose.Types.ObjectId();
    probeUserIds.push(testUserInvalidDate);

    // Playback with null playedAt
    const recentInvalid1 = new mongoose.Types.ObjectId();
    probeRecentIds.push(recentInvalid1);
    await db.collection("recentlyplayeds").insertOne({
      _id: recentInvalid1,
      user: testUserInvalidDate,
      song: probeTrack._id,
      playedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Playback with future date (+5 days)
    const testUserFuture = new mongoose.Types.ObjectId();
    probeUserIds.push(testUserFuture);
    const recentFuture = new mongoose.Types.ObjectId();
    probeRecentIds.push(recentFuture);
    await db.collection("recentlyplayeds").insertOne({
      _id: recentFuture,
      user: testUserFuture,
      song: probeTrack._id,
      playedAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const zeroResInvalid = await fetch(`${BASE_URL}/api/artists/artist-Zeropage`);
    const zeroDataInvalid = await zeroResInvalid.json();
    const zeroArtistInvalid = zeroDataInvalid.data?.artist;

    record(
      `5.1 Invalid/null/future playedAt records are safely excluded without error (expected: ${baselineZeropageListeners + 3}, found: ${zeroArtistInvalid?.monthlyListeners})`,
      zeroArtistInvalid?.monthlyListeners === baselineZeropageListeners + 3
    );

    // --- 6. ARTIST WITH ZERO PLAYS IN 30 DAYS ---
    console.log("\n--- 6. Testing Catalogue Artist with Zero Plays ---");
    const curatedNames = (await db.collection("artists").find({}).toArray()).map((a) => a.name);
    const allCatalogueSongs = await db.collection("songs").find({}).toArray();
    const playedSongIds = (await db.collection("recentlyplayeds").find({}).toArray()).map((r) => r.song?.toString());
    const dynamicUnplayedSong = allCatalogueSongs.find(
      (s) => !curatedNames.includes(s.artist) && !playedSongIds.includes(s._id.toString())
    );

    if (dynamicUnplayedSong) {
      const unplayedArtistName = dynamicUnplayedSong.artist;
      const unplayedRes = await fetch(`${BASE_URL}/api/artists/artist-${encodeURIComponent(unplayedArtistName)}`);
      const unplayedData = await unplayedRes.json();
      const unplayedArtist = unplayedData.data?.artist;

      record(
        `6.1 Catalogue artist with zero 30-day plays (${unplayedArtistName}) returns monthlyListeners=0 without fabrication`,
        unplayedRes.status === 200 && unplayedArtist?.monthlyListeners === 0
      );
    } else {
      record("6.1 Artist with zero 30-day plays check skipped (no unplayed tracks)", true);
    }

    // --- 7. PLAY METRICS & INVARIANTS NON-MUTATION CHECK ---
    console.log("\n--- 7. Play Counts Non-Mutation & Invariants ---");
    const probeAfterTrack = await db.collection("songs").findOne({ _id: probeTrack._id });

    record(
      "7.1 Probe track realPlays was NOT modified by monthly listeners calculation",
      probeAfterTrack.realPlays === probeInitialRealPlays
    );
    record(
      "7.2 Probe track demoPlays was NOT modified by monthly listeners calculation",
      probeAfterTrack.demoPlays === probeInitialDemoPlays
    );
    record(
      "7.3 Probe track plays was NOT modified by monthly listeners calculation",
      probeAfterTrack.plays === probeInitialPlays
    );
    record(
      "7.4 Arithmetic invariant (plays = realPlays + demoPlays) remains 100% intact",
      probeAfterTrack.plays === probeAfterTrack.realPlays + probeAfterTrack.demoPlays
    );

  } finally {
    // --- 8. CLEANUP & TEARDOWN ---
    console.log("\n--- 8. Cleanup & Database Hygiene ---");
    if (probeRecentIds.length > 0) {
      const delRecent = await db.collection("recentlyplayeds").deleteMany({ _id: { $in: probeRecentIds } });
      console.log(`  Cleaned up ${delRecent.deletedCount} probe RecentlyPlayed records.`);
    }

    const finalSongCount = await db.collection("songs").countDocuments();
    const finalUserCount = await db.collection("users").countDocuments();
    const finalPlaylistCount = await db.collection("playlists").countDocuments();
    const finalRecentCount = await db.collection("recentlyplayeds").countDocuments();

    record(
      `8.1 Songs collection intact (expected: ${initialSongCount}, found: ${finalSongCount})`,
      finalSongCount === initialSongCount
    );
    record(
      `8.2 Users collection intact (expected: ${initialUserCount}, found: ${finalUserCount})`,
      finalUserCount === initialUserCount
    );
    record(
      `8.3 Playlists collection intact (expected: ${initialPlaylistCount}, found: ${finalPlaylistCount})`,
      finalPlaylistCount === initialPlaylistCount
    );
    record(
      `8.4 RecentlyPlayed collection restored to baseline count (${initialRecentCount})`,
      finalRecentCount === initialRecentCount
    );
  }

  console.log("\n==================== VERIFICATION SUMMARY ====================");
  console.log(`Passed: ${results.passed} / ${results.passed + results.failed}`);
  console.log(`Failed: ${results.failed}`);

  await mongoose.disconnect();

  if (results.failed > 0) {
    process.exit(1);
  }
}

runListenerTests().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
