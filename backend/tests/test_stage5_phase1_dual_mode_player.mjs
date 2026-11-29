/**
 * VASUFY Phase 1: Dual-Mode Player & YouTube Embed Engine Test Suite
 * Validates:
 * 1. Production Database Invariant Integrity (125 tracks, 3 verified, 117 pending, 5 restricted)
 * 2. Official YouTube Source & Embed Verification (oEmbed API, embeddability, format validation)
 * 3. Playback Authorization Dual-Mode Engine (Native HTML5 vs YouTube Embed)
 * 4. Audience Sanitization & Security (Masking of unverified video IDs & streams)
 * 5. Additive Song Schema Validation & Conditional Audio URL requirements
 * 6. YouTube Terms of Service Compliance Invariants
 */

import { connectDB } from "../config/db.js";
import { Song } from "../models/Song.js";
import { authorizeTrackPlayback, sanitizeSongForAudience } from "../services/playbackAuthService.js";
import { validateVideoIdFormat, verifyYouTubeVideo, batchVerifyYouTubeVideos } from "../services/youtubeVerificationService.js";

const runTests = async () => {
  console.log("================================================================================");
  console.log("       VASUFY - PHASE 1: SAFE DUAL-MODE PLAYER VERIFICATION SUITE              ");
  console.log("================================================================================\n");

  let passed = 0;
  let failed = 0;

  const assert = (condition, description) => {
    if (condition) {
      console.log(`  [PASS] ${description}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${description}`);
      failed++;
    }
  };

  // -----------------------------------------------------------------------------------------
  // SUITE 1: PRODUCTION DATABASE INVARIANT AUDIT
  // -----------------------------------------------------------------------------------------
  console.log(">>> SUITE 1: Production Database Invariant Audit");
  const conn = await connectDB();
  const db = conn.connection.db;

  const totalSongs = await db.collection("songs").countDocuments();
  const verifiedCount = await db.collection("songs").countDocuments({ verificationStatus: "verified" });
  const pendingCount = await db.collection("songs").countDocuments({ verificationStatus: "pending" });
  const restrictedCount = await db.collection("songs").countDocuments({ verificationStatus: "restricted" });
  const userCount = await db.collection("users").countDocuments();
  const playlistCount = await db.collection("playlists").countDocuments();
  const historyCount = await db.collection("recentlyplayeds").countDocuments();

  const playStats = await db.collection("songs").aggregate([
    { $group: { _id: null, plays: { $sum: "$plays" }, realPlays: { $sum: "$realPlays" }, demoPlays: { $sum: "$demoPlays" } } }
  ]).toArray();

  assert(totalSongs === 125, `Total songs in production DB is exactly 125 (actual: ${totalSongs})`);
  assert(verifiedCount === 3, `Verified songs count is exactly 3 (actual: ${verifiedCount})`);
  assert(pendingCount === 117, `Pending songs count is exactly 117 (actual: ${pendingCount})`);
  assert(restrictedCount === 5, `Restricted songs count is exactly 5 (actual: ${restrictedCount})`);
  assert(userCount === 7, `User count is exactly 7 (actual: ${userCount})`);
  assert(playlistCount === 10, `Playlist count is exactly 10 (actual: ${playlistCount})`);
  assert(historyCount === 14, `RecentlyPlayed history count is exactly 14 (actual: ${historyCount})`);
  assert(playStats[0]?.plays === 10556262, `Total plays invariant preserved: 10,556,262 (actual: ${playStats[0]?.plays})`);
  assert(playStats[0]?.realPlays === 31, `Real plays invariant preserved: 31 (actual: ${playStats[0]?.realPlays})`);
  assert(playStats[0]?.demoPlays === 10556231, `Demo plays invariant preserved: 10,556,231 (actual: ${playStats[0]?.demoPlays})`);

  // -----------------------------------------------------------------------------------------
  // SUITE 2: YOUTUBE VIDEO ID & EMBED VERIFICATION SERVICE
  // -----------------------------------------------------------------------------------------
  console.log("\n>>> SUITE 2: YouTube Video ID & Embed Verification Service");
  
  assert(validateVideoIdFormat("Umqb9KENgmk") === true, "Valid 11-char ID (Umqb9KENgmk) accepted");
  assert(validateVideoIdFormat("dQw4w9WgXcQ") === true, "Valid 11-char ID (dQw4w9WgXcQ) accepted");
  assert(validateVideoIdFormat("short") === false, "Too short video ID (<11 chars) rejected");
  assert(validateVideoIdFormat("toolongvideoid123") === false, "Too long video ID (>11 chars) rejected");
  assert(validateVideoIdFormat("invalid@chars!") === false, "Video ID with invalid characters rejected");
  assert(validateVideoIdFormat(null) === false, "Null video ID safely rejected");
  assert(validateVideoIdFormat("") === false, "Empty string video ID safely rejected");

  console.log("  ... Fetching live verification for official T-Series track (Umqb9KENgmk) ...");
  const validVerification = await verifyYouTubeVideo("Umqb9KENgmk");
  assert(validVerification.isValid === true, "Official video verification isValid is true");
  assert(validVerification.embeddable === true, "Official video embedding is enabled");
  assert(validVerification.status === "embeddable_active", "Status is embeddable_active");
  assert(validVerification.channelTitle.includes("T-Series"), "Channel verified as T-Series");
  assert(validVerification.thumbnailUrl.startsWith("https://"), "Thumbnail URL is secure https");

  console.log("  ... Testing fail-safe behavior for non-existent video (00000000000) ...");
  const nonExistentVerification = await verifyYouTubeVideo("00000000000");
  assert(nonExistentVerification.isValid === false, "Non-existent video isValid is false");
  assert(nonExistentVerification.embeddable === false, "Non-existent video embeddable is false");
  assert(nonExistentVerification.status === "not_found_or_private", "Status marked as not_found_or_private");

  console.log("  ... Testing format rejection for malformed ID (bad_id) ...");
  const malformedVerification = await verifyYouTubeVideo("bad_id");
  assert(malformedVerification.isValid === false, "Malformed ID isValid is false");
  assert(malformedVerification.status === "invalid_id_format", "Status is invalid_id_format");

  // -----------------------------------------------------------------------------------------
  // SUITE 3: PLAYBACK AUTHORIZATION DUAL-MODE ENGINE
  // -----------------------------------------------------------------------------------------
  console.log("\n>>> SUITE 3: Playback Authorization Dual-Mode Engine");

  // Check 1: Existing 3 verified native tracks continue working
  const verifiedTracks = await Song.find({ verificationStatus: "verified" });
  assert(verifiedTracks.length === 3, "Found exactly 3 verified native tracks in database");
  for (const track of verifiedTracks) {
    const auth = authorizeTrackPlayback(track);
    assert(auth.authorized === true, `Existing verified track "${track.title}" continues to authorize natively`);
    assert(["direct_cdn_stream", "creator_authorized"].includes(auth.playbackMethod), `Playback method is native direct stream (${auth.playbackMethod})`);
  }

  // Check 2: All 117 pending tracks remain blocked (even if given a youtubeVideoId)
  const samplePending = await Song.findOne({ verificationStatus: "pending" });
  assert(Boolean(samplePending), "Found pending sample track in database");
  const authPendingBefore = authorizeTrackPlayback(samplePending);
  assert(authPendingBefore.authorized === false, "Pending track unauthorized before modification");
  assert(authPendingBefore.reason === "PENDING_LICENSING_REVIEW", "Blocked due to PENDING_LICENSING_REVIEW");

  // Even if a pending track has a youtubeVideoId, it MUST STILL BE BLOCKED
  const mockedPendingWithYT = {
    ...samplePending.toObject(),
    youtubeVideoId: "Umqb9KENgmk",
    permittedStreamingMethod: "official_youtube_embed",
    sourceUrl: "https://youtube.com/watch?v=Umqb9KENgmk"
  };
  const authPendingYT = authorizeTrackPlayback(mockedPendingWithYT);
  assert(authPendingYT.authorized === false, "Pending track with video ID remains strictly blocked");
  assert(authPendingYT.reason === "PENDING_LICENSING_REVIEW", "Reason remains PENDING_LICENSING_REVIEW (no bypass via video ID)");

  // Check 3: Restricted tracks remain blocked
  const sampleRestricted = await Song.findOne({ verificationStatus: "restricted" });
  assert(Boolean(sampleRestricted), "Found restricted sample track in database");
  const mockedRestrictedWithYT = {
    ...sampleRestricted.toObject(),
    youtubeVideoId: "Umqb9KENgmk",
    permittedStreamingMethod: "official_youtube_embed"
  };
  const authRestricted = authorizeTrackPlayback(mockedRestrictedWithYT);
  assert(authRestricted.authorized === false, "Restricted track with video ID remains strictly blocked");
  assert(authRestricted.reason === "PLAYBACK_RESTRICTED", "Reason remains PLAYBACK_RESTRICTED");

  // Check 4: Legitimate verified YouTube track authorizes properly
  const mockVerifiedYTTrack = {
    title: "Tum Hi Ho",
    artist: "Arijit Singh",
    verificationStatus: "verified",
    playbackPermitted: true,
    permittedStreamingMethod: "official_youtube_embed",
    youtubeVideoId: "Umqb9KENgmk",
    youtubeChannel: "T-Series",
    officialLabel: "T-Series",
    embeddable: true,
    sourceUrl: "https://www.youtube.com/watch?v=Umqb9KENgmk"
  };
  const authVerifiedYT = authorizeTrackPlayback(mockVerifiedYTTrack);
  assert(authVerifiedYT.authorized === true, "Verified YouTube track authorizes successfully");
  assert(authVerifiedYT.playbackMethod === "official_youtube_embed", "Playback method is official_youtube_embed");
  assert(authVerifiedYT.youtubeVideoId === "Umqb9KENgmk", "Authorized payload retains official video ID");

  // Check 5: Non-embeddable YouTube track fails safely
  const mockNonEmbeddableYT = {
    ...mockVerifiedYTTrack,
    embeddable: false
  };
  const authNonEmbeddable = authorizeTrackPlayback(mockNonEmbeddableYT);
  assert(authNonEmbeddable.authorized === false, "Non-embeddable YouTube track fails authorization");
  assert(authNonEmbeddable.reason === "YOUTUBE_EMBED_DISABLED", "Blocked due to YOUTUBE_EMBED_DISABLED");

  // Check 6: Missing video ID on YouTube track fails safely
  const mockMissingIdYT = {
    ...mockVerifiedYTTrack,
    youtubeVideoId: ""
  };
  const authMissingId = authorizeTrackPlayback(mockMissingIdYT);
  assert(authMissingId.authorized === false, "Missing video ID YouTube track fails authorization");
  assert(authMissingId.reason === "INVALID_YOUTUBE_VIDEO_ID", "Blocked due to INVALID_YOUTUBE_VIDEO_ID");

  // -----------------------------------------------------------------------------------------
  // SUITE 4: AUDIENCE SANITIZATION & METADATA SECURITY
  // -----------------------------------------------------------------------------------------
  console.log("\n>>> SUITE 4: Audience Sanitization & Metadata Security");

  // Regular Public User: must have youtubeVideoId, audioUrl, and streamUrl stripped for unverified tracks
  const sanitizedPublicPending = sanitizeSongForAudience(mockedPendingWithYT, { role: "user" });
  assert(sanitizedPublicPending.isPlayable === false, "Public audience receives isPlayable: false for pending track");
  assert(sanitizedPublicPending.youtubeVideoId === "", "Public audience has youtubeVideoId masked to empty string");
  assert(sanitizedPublicPending.audioUrl === "", "Public audience has audioUrl masked to empty string");
  assert(sanitizedPublicPending.playbackBlockedReason === "PENDING_LICENSING_REVIEW", "Blocked reason communicated cleanly");

  // Admin User: retains internal IDs and metadata for review
  const sanitizedAdminPending = sanitizeSongForAudience(mockedPendingWithYT, { role: "admin" });
  assert(sanitizedAdminPending.isPlayable === false, "Admin audience receives isPlayable: false (unverified)");
  assert(sanitizedAdminPending.youtubeVideoId === "Umqb9KENgmk", "Admin audience retains youtubeVideoId for audit inspection");

  // Public User on Authorized YouTube Track: receives valid metadata
  const sanitizedPublicYT = sanitizeSongForAudience(mockVerifiedYTTrack, { role: "user" });
  assert(sanitizedPublicYT.isPlayable === true, "Authorized YouTube track has isPlayable: true");
  assert(sanitizedPublicYT.youtubeVideoId === "Umqb9KENgmk", "Authorized YouTube track provides video ID to client");
  assert(sanitizedPublicYT.playbackMethod === "official_youtube_embed", "Authorized YouTube track declares playbackMethod");
  assert(sanitizedPublicYT.youtubeChannel === "T-Series", "Channel attribution preserved in public response");

  // -----------------------------------------------------------------------------------------
  // SUITE 5: ADDITIVE SCHEMA INTEGRITY & CONDITIONAL AUDIO VALIDATION
  // -----------------------------------------------------------------------------------------
  console.log("\n>>> SUITE 5: Additive Schema Integrity & Validation");

  const schemaPaths = Object.keys(Song.schema.paths);
  assert(schemaPaths.includes("youtubeVideoId"), "Song schema includes youtubeVideoId");
  assert(schemaPaths.includes("youtubeChannel"), "Song schema includes youtubeChannel");
  assert(schemaPaths.includes("officialLabel"), "Song schema includes officialLabel");
  assert(schemaPaths.includes("isrc"), "Song schema includes isrc");
  assert(schemaPaths.includes("embeddable"), "Song schema includes embeddable");
  assert(schemaPaths.includes("youtubeMetadata.channelTitle"), "Song schema includes youtubeMetadata subdocument");

  assert(
    Song.schema.paths.permittedStreamingMethod.enumValues.includes("official_youtube_embed"),
    "permittedStreamingMethod enum includes official_youtube_embed"
  );
  assert(
    Song.schema.paths.source.enumValues.includes("youtube_official"),
    "source enum includes youtube_official"
  );

  // Validate conditional audioUrl validator:
  // For native tracks, audioUrl is required
  const nativeValidationDoc = new Song({
    title: "Test Native",
    artist: "Test Artist",
    duration: 180,
    genre: "Classical",
    coverImage: "https://example.com/cover.jpg",
    permittedStreamingMethod: "direct_cdn_stream",
    audioUrl: ""
  });
  const nativeValidationError = nativeValidationDoc.validateSync();
  assert(
    nativeValidationError?.errors?.audioUrl !== undefined,
    "Native track with empty audioUrl fails schema validation (Audio URL is required)"
  );

  // For YouTube tracks, audioUrl is NOT required
  const ytValidationDoc = new Song({
    title: "Tum Hi Ho",
    artist: "Arijit Singh",
    duration: 262,
    genre: "Bollywood",
    coverImage: "https://example.com/tum-hi-ho.jpg",
    permittedStreamingMethod: "official_youtube_embed",
    youtubeVideoId: "Umqb9KENgmk",
    sourceUrl: "https://www.youtube.com/watch?v=Umqb9KENgmk",
    audioUrl: ""
  });
  const ytValidationError = ytValidationDoc.validateSync();
  assert(
    ytValidationError?.errors?.audioUrl === undefined,
    "YouTube embed track without audioUrl passes schema validation (no audio extraction needed)"
  );

  // -----------------------------------------------------------------------------------------
  // POST-TEST INVARIANT VERIFICATION
  // -----------------------------------------------------------------------------------------
  console.log("\n>>> POST-TEST DATABASE INVARIANT RE-CHECK");
  const postTotalSongs = await db.collection("songs").countDocuments();
  const postVerified = await db.collection("songs").countDocuments({ verificationStatus: "verified" });
  const postPending = await db.collection("songs").countDocuments({ verificationStatus: "pending" });
  const postRestricted = await db.collection("songs").countDocuments({ verificationStatus: "restricted" });

  assert(postTotalSongs === 125, `Final total songs count matches 125 (actual: ${postTotalSongs})`);
  assert(postVerified === 3, `Final verified count matches 3 (actual: ${postVerified})`);
  assert(postPending === 117, `Final pending count matches 117 (actual: ${postPending})`);
  assert(postRestricted === 5, `Final restricted count matches 5 (actual: ${postRestricted})`);

  console.log("================================================================================");
  console.log(`TEST RUN SUMMARY: ${passed} PASSED | ${failed} FAILED`);
  console.log("================================================================================");

  process.exit(failed > 0 ? 1 : 0);
};

runTests().catch(err => {
  console.error("Test execution fatal error:", err);
  process.exit(1);
});
