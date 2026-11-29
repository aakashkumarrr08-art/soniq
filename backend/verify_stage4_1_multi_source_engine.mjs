import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { BaseAdapter } from "./services/adapters/BaseAdapter.js";
import { JamendoAdapter } from "./services/adapters/JamendoAdapter.js";
import { ArchiveOrgAdapter } from "./services/adapters/ArchiveOrgAdapter.js";
import { getAdapter, getSupportedProviders } from "./services/adapters/index.js";
import {
  resolveArtistAndAlbum,
  linkSongToAlbum,
  checkDuplicateTrack,
  ingestSingleTrack,
  ingestFromProvider,
} from "./services/ingestionService.js";

const BASE_URL = "http://localhost:5001";
const MONGO_URI = "mongodb://127.0.0.1:27017/vasufy";

async function runStage41Tests() {
  console.log("============================================================================");
  console.log("  VASUFY STAGE 4.1: MULTI-SOURCE MUSIC INGESTION ENGINE VERIFICATION SUITE  ");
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

  // Record initial database baseline snapshots
  const initialSongs = await db.collection("songs").find({}).toArray();
  const initialUsers = await db.collection("users").countDocuments();
  const initialPlaylists = await db.collection("playlists").countDocuments();
  const initialArtists = await db.collection("artists").find({}).toArray();
  const initialAlbums = await db.collection("albums").find({}).toArray();
  const initialSyncLogs = await db.collection("synclogs").find({}).toArray();

  const initialSongIds = initialSongs.map((s) => s._id);
  const initialArtistIds = initialArtists.map((a) => a._id);
  const initialAlbumIds = initialAlbums.map((a) => a._id);
  const initialSyncLogIds = initialSyncLogs.map((l) => l._id);

  try {
    // --- 1. PROVIDER ADAPTER ARCHITECTURE & HEALTH CHECKS ---
    console.log("--- 1. Provider Adapter Architecture & Real API Probes ---");

    // 1.1 BaseAdapter interface contract
    const base = new BaseAdapter("mock_base");
    let baseThrowsHealth = false;
    try {
      await base.checkHealth();
    } catch {
      baseThrowsHealth = true;
    }
    record("1.1 BaseAdapter interface enforces contract (unimplemented methods throw)", baseThrowsHealth);

    // 1.2 JamendoAdapter interface & registration
    const jamendo = getAdapter("jamendo");
    record(
      "1.2 JamendoAdapter is registered and implements checkHealth, searchTracks, normalizeMetadata, parseLicense",
      jamendo instanceof JamendoAdapter &&
        typeof jamendo.checkHealth === "function" &&
        typeof jamendo.searchTracks === "function" &&
        typeof jamendo.normalizeMetadata === "function" &&
        typeof jamendo.parseLicense === "function"
    );

    // 1.3 Real Jamendo API health probe
    const jamendoHealth = await jamendo.checkHealth();
    record(
      `1.3 Real Jamendo health check executed (status: ${jamendoHealth.status}, configured: ${jamendoHealth.configured})`,
      typeof jamendoHealth.status === "string" && typeof jamendoHealth.configured === "boolean"
    );

    // 1.4 ArchiveOrgAdapter interface & registration
    const archiveOrg = getAdapter("archive_org");
    record(
      "1.4 ArchiveOrgAdapter is registered and implements checkHealth, searchTracks, normalizeMetadata, parseLicense",
      archiveOrg instanceof ArchiveOrgAdapter &&
        typeof archiveOrg.checkHealth === "function" &&
        typeof archiveOrg.searchTracks === "function" &&
        typeof archiveOrg.normalizeMetadata === "function" &&
        typeof archiveOrg.parseLicense === "function"
    );

    // 1.5 Real Internet Archive API health probe
    const archiveHealth = await archiveOrg.checkHealth();
    record(
      `1.5 Real Internet Archive health check executed (status: ${archiveHealth.status}, reachable: ${archiveHealth.configured})`,
      archiveHealth.status === "active" && archiveHealth.configured === true
    );

    // --- 2. METADATA NORMALIZATION & LICENSE PARSING ---
    console.log("\n--- 2. Metadata Normalization & License Parsing ---");

    // 2.1 Jamendo Normalization
    const mockJamendoRaw = {
      id: "998877",
      name: "Cosmic Odyssey",
      artist_name: "Starlight Producer",
      album_name: "Nebula Dreams",
      releasedate: "2023-05-15",
      duration: 215,
      audio: "https://mp3d.jamendo.com/download/track/998877/mp32/",
      image: "https://usercontent.jamendo.com?type=album&id=123",
      license_ccurl: "http://creativecommons.org/licenses/by-nc-nd/4.0/",
      audiodownload_allowed: true,
      musicinfo: { tags: { genres: ["ambient"], vartags: ["space"] } },
    };
    const normJamendo = jamendo.normalizeMetadata(mockJamendoRaw, { requestedGenre: "Electronic" });

    record(
      "2.1 Jamendo normalization standardizes all canonical fields",
      normJamendo.title === "Cosmic Odyssey" &&
        normJamendo.artist === "Starlight Producer" &&
        normJamendo.source === "jamendo" &&
        normJamendo.sourceTrackId === "998877" &&
        normJamendo.duration === 215
    );
    record(
      "2.2 Jamendo license parser correctly standardizes CC deed (CC BY-NC-ND)",
      normJamendo.license.includes("CC BY-NC-ND") && normJamendo.licenceUrl === "http://creativecommons.org/licenses/by-nc-nd/4.0/"
    );

    // 2.3 Archive.org Normalization with explicit CC License
    const mockArchiveRawCC = {
      identifier: "starlight_synth_session_2021",
      title: "Starlight Synth Session",
      creator: "Aurora Ensemble",
      album: "Analog Explorations",
      date: "2021-11-20T00:00:00Z",
      duration: 340,
      licenseurl: "http://creativecommons.org/licenses/by-sa/4.0/",
      audioUrl: "https://archive.org/download/starlight_synth_session_2021/synth.mp3",
      genre: "Synthwave",
      language: "eng",
    };
    const normArchiveCC = archiveOrg.normalizeMetadata(mockArchiveRawCC);

    record(
      "2.3 Archive.org normalization standardizes canonical fields and source='archive_org'",
      normArchiveCC.title === "Starlight Synth Session" &&
        normArchiveCC.artist === "Aurora Ensemble" &&
        normArchiveCC.source === "archive_org" &&
        normArchiveCC.sourceTrackId === "starlight_synth_session_2021"
    );
    record(
      "2.4 Archive.org CC license parsed and verified (CC BY-SA 4.0)",
      normArchiveCC.license.includes("CC BY-SA") && normArchiveCC.licenceUrl === "http://creativecommons.org/licenses/by-sa/4.0/"
    );

    // 2.5 Archive.org Unconfirmed License & Unknown Date
    const mockArchiveRawUnconfirmed = {
      identifier: "mystery_acoustic_tape_1999",
      title: "Mystery Acoustic Tape",
      creator: "Unknown Folk Group",
      // date missing
      // licenseurl missing
      audioUrl: "https://archive.org/download/mystery_acoustic_tape_1999/folk.mp3",
    };
    const normArchiveUnconfirmed = archiveOrg.normalizeMetadata(mockArchiveRawUnconfirmed);

    record(
      "2.5 Archive.org unknown release date is strictly preserved as null (never fabricated)",
      normArchiveUnconfirmed.releaseDate === null
    );
    record(
      "2.6 Archive.org unconfirmed license is safely flagged without assuming redistribution rights",
      normArchiveUnconfirmed.license === "Unconfirmed License / Under Review" &&
        normArchiveUnconfirmed.licenceUrl === "" &&
        normArchiveUnconfirmed.downloadPermission === false
    );

    // --- 3. SAFE ARTIST & ALBUM RESOLUTION ---
    console.log("\n--- 3. Safe Artist & Album Resolution ---");

    const probeArtistName = `Stage41 Test Artist ${Date.now()}`;
    const probeTrackMeta1 = {
      artist: probeArtistName,
      genre: "Ambient",
      albumTitle: "Debut Tape",
      coverImage: "https://example.com/cover1.jpg",
      releaseDate: null,
    };

    // 3.1 Initial Artist & Album Resolution
    const res1 = await resolveArtistAndAlbum(probeTrackMeta1);

    record("3.1 Artist atomic upsert succeeds without operator conflicts", res1.artist && res1.artist.name === probeArtistName);
    record("3.2 Newly imported artist receives verified=false badge", res1.artist.verified === false);
    record("3.3 Album upsert preserves releaseDate=null for unknown dates", res1.album.releaseDate === null);

    // 3.2 Subsequent Upsert with Additional Genre (Checking $addToSet behavior)
    const probeTrackMeta2 = {
      artist: probeArtistName,
      genre: "Electronic", // new genre
      albumTitle: "Debut Tape", // same album
      coverImage: "https://example.com/cover2.jpg",
      releaseDate: null,
    };
    const res2 = await resolveArtistAndAlbum(probeTrackMeta2);

    record(
      "3.4 Subsequent artist upsert appends new genre via $addToSet without duplicates",
      res2.artist.genres.includes("Ambient") && res2.artist.genres.includes("Electronic")
    );
    record("3.5 Subsequent artist upsert maintains verified=false badge", res2.artist.verified === false);

    // 3.3 Curated Artist Protection Check
    const curatedNeon = await db.collection("artists").findOne({ name: "Neon Horizon" });
    const curatedBeforeVerified = curatedNeon.verified;

    const curatedProbeMeta = {
      artist: "Neon Horizon",
      genre: "Synthwave",
      albumTitle: "Cyber City Nights",
    };
    const resCurated = await resolveArtistAndAlbum(curatedProbeMeta);

    record(
      "3.6 Curated platform artist (Neon Horizon) verification status remains strictly intact (verified=true)",
      resCurated.artist.verified === true && resCurated.artist.verified === curatedBeforeVerified
    );

    // 3.4 Idempotent Track Linking & TotalTracks Invariant
    const mockSongId1 = new mongoose.Types.ObjectId();
    await linkSongToAlbum(res1.album._id, mockSongId1);

    const albumAfterLink1 = await db.collection("albums").findOne({ _id: res1.album._id });
    record(
      "3.7 Album track linking updates songs array and totalTracks matches songs.length",
      albumAfterLink1.songs.length === 1 && albumAfterLink1.totalTracks === 1
    );

    // Add duplicate songId
    await linkSongToAlbum(res1.album._id, mockSongId1);
    const albumAfterLinkDup = await db.collection("albums").findOne({ _id: res1.album._id });
    record(
      "3.8 Duplicate track link is idempotent (songs.length=1, totalTracks=1)",
      albumAfterLinkDup.songs.length === 1 && albumAfterLinkDup.totalTracks === 1
    );

    // --- 4. CROSS-PROVIDER DEDUPLICATION ---
    console.log("\n--- 4. Cross-Provider Deduplication ---");

    // Ingest probe song 1 (Jamendo source)
    const ingestProbe1 = await ingestSingleTrack({
      title: "Unique Horizon Echo",
      artist: "Starlight Producer",
      audioUrl: "https://example.com/audio1.mp3",
      coverImage: "https://example.com/cover1.jpg",
      source: "jamendo",
      sourceTrackId: "jam_99001",
      genre: "Electronic",
      licenceName: "Creative Commons Attribution (CC BY)",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      duration: 180,
    });

    record("4.1 Ingestion of probe track succeeds", ingestProbe1.success === true);

    // 4.2 Exact duplicate check (same source and sourceTrackId)
    const dupExact = await checkDuplicateTrack({
      source: "jamendo",
      sourceTrackId: "jam_99001",
      title: "Different Title",
      artist: "Different Artist",
    });
    record("4.2 Exact (source, sourceTrackId) match is caught and rejected", dupExact.isDuplicate && dupExact.reason === "exact_source_id");

    // 4.3 Cross-provider duplicate check (different source, same normalized title + artist)
    const dupCross = await checkDuplicateTrack({
      source: "archive_org",
      sourceTrackId: "ia_archive_unique_echo",
      title: "unique horizon echo", // lowercase match
      artist: "starlight producer",
    });
    record(
      "4.3 Cross-provider match on normalized (title, artist) is caught and rejected",
      dupCross.isDuplicate && dupCross.reason === "cross_provider_title_artist"
    );

    // 4.4 Missing mandatory fields handling
    const invalidTrackResult = await ingestSingleTrack({
      title: "", // missing
      artist: "Some Artist",
      audioUrl: "", // missing
      sourceTrackId: "ia_missing",
      source: "archive_org",
    });
    record("4.4 Missing mandatory fields are safely skipped without error", invalidTrackResult.success === false && invalidTrackResult.skipped === true);

    // --- 5. LICENSING DEFAULTS & PLAYBACK SAFETY ---
    console.log("\n--- 5. Licensing Defaults & Playback Safety ---");

    const probeSong = ingestProbe1.song;
    record(
      "5.1 Imported track defaults strictly to verificationStatus='pending'",
      probeSong.verificationStatus === "pending"
    );
    record("5.2 Imported track defaults strictly to playbackPermitted=false", probeSong.playbackPermitted === false);
    record("5.3 Imported track defaults strictly to permittedStreamingMethod='unconfirmed'", probeSong.permittedStreamingMethod === "unconfirmed");
    record("5.4 Imported track defaults strictly to realPlays=0, demoPlays=0, plays=0", probeSong.realPlays === 0 && probeSong.demoPlays === 0 && probeSong.plays === 0);

    // 5.5 Public API endpoint masks streamUrl
    const pubRes = await fetch(`${BASE_URL}/api/songs/${probeSong._id}`);
    const pubData = await pubRes.json();
    const pubSong = pubData.data?.song;

    record(
      "5.5 Public API (GET /api/songs/:id) masks stream URL on newly ingested pending track",
      pubRes.status === 200 && (!pubSong.streamUrl || pubSong.streamUrl === "") && pubSong.isPlayable === false
    );

    // 5.6 Central playback authorization blocks pending track
    const playRes = await fetch(`${BASE_URL}/api/songs/${probeSong._id}/play`, { method: "POST" });
    record(
      "5.6 Playback authorization (POST /api/songs/:id/play) strictly blocks pending track (403 PENDING_LICENSING_REVIEW)",
      playRes.status === 403
    );

    // --- 6. SYNC SAFETY, BOUNDED PAGINATION & CANCELLATION ---
    console.log("\n--- 6. Sync Safety, Bounded Pagination & Cancellation ---");

    // 6.1 Test cancellation support with AbortController
    const abortCtrl = new AbortController();
    abortCtrl.abort(); // pre-abort

    const cancelResult = await ingestFromProvider("archive_org", {
      limit: 5,
      skipHealthCheck: true,
      signal: abortCtrl.signal,
    });

    record("6.1 Ingestion honors AbortSignal and aborts gracefully", cancelResult.success === false && cancelResult.code === "SYNC_CANCELLED");

    // 6.2 Test bounded mock ingestion through ingestFromProvider
    const mockSyncTracks = [
      {
        id: "mock_jam_001",
        name: "Mock Track Alpha",
        artist_name: "Mock Artist Alpha",
        duration: 200,
        audio: "https://example.com/alpha.mp3",
        image: "https://example.com/alpha.jpg",
        license_ccurl: "https://creativecommons.org/licenses/by/4.0/",
      },
      {
        id: "mock_jam_002",
        name: "Mock Track Beta",
        artist_name: "Mock Artist Beta",
        duration: 190,
        audio: "https://example.com/beta.mp3",
        image: "https://example.com/beta.jpg",
        license_ccurl: "https://creativecommons.org/licenses/by/4.0/",
      },
    ];

    const syncRes = await ingestFromProvider("jamendo", {
      limit: 2,
      mockTracks: mockSyncTracks,
      skipHealthCheck: true,
    });

    record(
      "6.2 ingestFromProvider successfully ingests bounded batch with SyncLog generation",
      syncRes.success === true &&
        (syncRes.data?.syncSummary?.importedCount === 2 || syncRes.data?.importedTracks?.length === 2) &&
        Boolean(syncRes.data?.syncLog)
    );

  } finally {
    // --- 7. DATABASE HYGIENE & BASELINE DATA PRESERVATION ---
    console.log("\n--- 7. Cleanup & Baseline Data Preservation ---");

    // Delete any songs created during the test
    await db.collection("songs").deleteMany({ _id: { $nin: initialSongIds } });
    // Delete any artists created during the test
    await db.collection("artists").deleteMany({ _id: { $nin: initialArtistIds } });
    // Delete any albums created during the test
    await db.collection("albums").deleteMany({ _id: { $nin: initialAlbumIds } });
    // Delete any synclogs created during the test
    await db.collection("synclogs").deleteMany({ _id: { $nin: initialSyncLogIds } });

    const finalSongs = await db.collection("songs").find({}).toArray();
    const finalUsers = await db.collection("users").countDocuments();
    const finalPlaylists = await db.collection("playlists").countDocuments();
    const finalArtists = await db.collection("artists").find({}).toArray();
    const finalAlbums = await db.collection("albums").find({}).toArray();

    record(`7.1 Songs collection restored to exact baseline (expected: ${initialSongs.length}, found: ${finalSongs.length})`, finalSongs.length === initialSongs.length);
    record(`7.2 Users collection intact (expected: ${initialUsers}, found: ${finalUsers})`, finalUsers === initialUsers);
    record(`7.3 Playlists collection intact (expected: ${initialPlaylists}, found: ${finalPlaylists})`, finalPlaylists === initialPlaylists);
    record(`7.4 Curated artists count intact (expected: ${initialArtists.length}, found: ${finalArtists.length})`, finalArtists.length === initialArtists.length);
    record(`7.5 Curated albums count intact (expected: ${initialAlbums.length}, found: ${finalAlbums.length})`, finalAlbums.length === initialAlbums.length);

    // Check licensing categorization
    const initialVerified = initialSongs.filter((s) => s.verificationStatus === "verified").length;
    const initialPending = initialSongs.filter((s) => s.verificationStatus === "pending").length;
    const initialRestricted = initialSongs.filter((s) => s.verificationStatus === "restricted").length;

    const verified = finalSongs.filter((s) => s.verificationStatus === "verified").length;
    const pending = finalSongs.filter((s) => s.verificationStatus === "pending").length;
    const restricted = finalSongs.filter((s) => s.verificationStatus === "restricted").length;

    const validCategorizations = finalSongs.every((s) =>
      ["verified", "pending", "restricted"].includes(s.verificationStatus)
    );

    const licensingPreserved =
      verified === initialVerified &&
      pending === initialPending &&
      restricted === initialRestricted &&
      validCategorizations &&
      verified > 0 &&
      restricted > 0;

    record(
      `7.6 Licensing categorization preserved (${verified} verified, ${pending} pending, ${restricted} restricted; valid enum on 100% tracks)`,
      licensingPreserved,
      licensingPreserved
        ? `Preserved exact baseline breakdown (${initialVerified}/${initialPending}/${initialRestricted})`
        : `Discrepancy: verified=${verified}/${initialVerified}, pending=${pending}/${initialPending}, restricted=${restricted}/${initialRestricted}`
    );

    // Check analytics invariant across all songs
    const allInvariantsValid = finalSongs.every((s) => (s.plays ?? 0) === (s.realPlays ?? 0) + (s.demoPlays ?? 0));
    record("7.7 Mathematical invariant (plays = realPlays + demoPlays) holds across all catalogue tracks", allInvariantsValid);
  }

  console.log("\n==================== VERIFICATION SUMMARY ====================");
  console.log(`Passed: ${results.passed} / ${results.passed + results.failed}`);
  console.log(`Failed: ${results.failed}`);

  await mongoose.disconnect();

  if (results.failed > 0) {
    process.exit(1);
  }
}

runStage41Tests().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
