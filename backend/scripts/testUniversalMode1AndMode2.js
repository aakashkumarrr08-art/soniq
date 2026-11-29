import { authorizeTrackPlayback, sanitizeSongForAudience } from "../services/playbackAuthService.js";

console.log("================================================================================");
console.log("        SONIQ MODE 1 & MODE 2 COMPREHENSIVE AUTHORIZATION TEST SUITE            ");
console.log("================================================================================\n");

const results = [];

function assertTest(suite, testNum, testName, condition, details = "") {
  const passed = Boolean(condition);
  results.push({ suite, testNum, testName, passed, details });
  console.log(`[${suite} #${testNum}] ${testName} -> ${passed ? "✅ PASS" : "❌ FAIL"} ${details ? `(${details})` : ""}`);
}

// -----------------------------------------------------------------------------
// MODE 1 TESTS (1 through 13)
// -----------------------------------------------------------------------------
console.log("--------------------------------------------------------------------------------");
console.log("MODE 1 (admin_control) TESTS (13 SCENARIOS)");
console.log("--------------------------------------------------------------------------------");

// 1. Verified song with valid YouTube source → ALLOW
const t1_verified_yt = {
  title: "Verified Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  verificationStatus: "verified",
  adminPlaybackEnabled: true,
  embeddable: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r1 = authorizeTrackPlayback(t1_verified_yt, null, "admin_control");
assertTest("MODE 1", 1, "Verified song with valid YouTube source → ALLOW", r1.authorized === true && r1.playbackMethod === "official_youtube_embed");

// 2. Unverified song with valid YouTube source → ALLOW
const t2_unverified_yt = {
  title: "Unverified Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  verificationStatus: "unverified",
  adminPlaybackEnabled: true,
  embeddable: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r2 = authorizeTrackPlayback(t2_unverified_yt, null, "admin_control");
assertTest("MODE 1", 2, "Unverified song with valid YouTube source → ALLOW", r2.authorized === true && r2.playbackMethod === "official_youtube_embed");

// 3. Pending song with valid YouTube source → ALLOW
const t3_pending_yt = {
  title: "Pending Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  verificationStatus: "pending",
  adminPlaybackEnabled: true,
  embeddable: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r3 = authorizeTrackPlayback(t3_pending_yt, null, "admin_control");
assertTest("MODE 1", 3, "Pending song with valid YouTube source → ALLOW", r3.authorized === true && r3.playbackMethod === "official_youtube_embed");

// 4. Pending label clearance with valid YouTube source → ALLOW
const t4_pending_label = {
  title: "Pending Label Clearance Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  licensingClassification: "PENDING_LABEL_CLEARANCE",
  verificationStatus: "pending",
  adminPlaybackEnabled: true,
  embeddable: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r4 = authorizeTrackPlayback(t4_pending_label, null, "admin_control");
assertTest("MODE 1", 4, "Pending label clearance with valid YouTube source → ALLOW", r4.authorized === true && r4.playbackMethod === "official_youtube_embed");

// 5. Incomplete provenance with valid YouTube source → ALLOW
const t5_incomplete_prov = {
  title: "Incomplete Provenance Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  licensingClassification: "INCOMPLETE_PROVENANCE",
  sourceUrl: "",
  licenceUrl: "",
  verificationStatus: "unverified",
  adminPlaybackEnabled: true,
  embeddable: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r5 = authorizeTrackPlayback(t5_incomplete_prov, null, "admin_control");
assertTest("MODE 1", 5, "Incomplete provenance with valid YouTube source → ALLOW", r5.authorized === true && r5.playbackMethod === "official_youtube_embed");

// 6. New eligible catalogue song → ALLOW by default
const t6_new_catalogue = {
  title: "Newly Discovered Catalogue Song",
  youtubeVideoId: "aGbPyM6lzBs",
  verificationStatus: "pending",
  embeddable: true,
  playbackSources: { youtube: { enabled: true, videoId: "aGbPyM6lzBs" }, directAudio: { enabled: false } }
};
const r6 = authorizeTrackPlayback(t6_new_catalogue, null, "admin_control");
assertTest("MODE 1", 6, "New eligible catalogue song → ALLOW by default", r6.authorized === true && r6.playbackMethod === "official_youtube_embed");

// 7. Admin-uploaded eligible song → ALLOW by default
const t7_admin_upload = {
  title: "Admin Uploaded Song",
  source: "admin_upload",
  audioUrl: "https://example.com/uploads/song.mp3",
  verificationStatus: "unverified",
  playbackSources: { directAudio: { enabled: true, audioUrl: "https://example.com/uploads/song.mp3" }, youtube: { enabled: false } }
};
const r7 = authorizeTrackPlayback(t7_admin_upload, null, "admin_control");
assertTest("MODE 1", 7, "Admin-uploaded eligible song → ALLOW by default", r7.authorized === true && r7.playbackMethod === "direct_cdn_stream");

// 8. Admin-disabled song → BLOCK
const t8_admin_disabled = {
  title: "Admin Disabled Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  adminPlaybackEnabled: false,
  verificationStatus: "verified",
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r8 = authorizeTrackPlayback(t8_admin_disabled, null, "admin_control");
assertTest("MODE 1", 8, "Admin-disabled song → BLOCK", r8.authorized === false && r8.reason === "ADMIN_DISABLED");

// 9. Restricted song → BLOCK
const t9_restricted = {
  title: "Restricted Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  verificationStatus: "restricted",
  adminPlaybackEnabled: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r9 = authorizeTrackPlayback(t9_restricted, null, "admin_control");
assertTest("MODE 1", 9, "Restricted song → BLOCK", r9.authorized === false && r9.reason === "PLAYBACK_RESTRICTED");

// 10. Takedown song → BLOCK
const t10_takedown = {
  title: "Takedown Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  isTakedown: true,
  adminPlaybackEnabled: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r10 = authorizeTrackPlayback(t10_takedown, null, "admin_control");
assertTest("MODE 1", 10, "Takedown song → BLOCK", r10.authorized === false && r10.reason === "PLAYBACK_RESTRICTED");

// 11. Broken YouTube embed with no alternative source → BLOCK
const t11_broken_yt = {
  title: "Broken YouTube Embed",
  youtubeVideoId: "dQw4w9WgXcQ",
  embeddable: false, // content owner disabled external embedding
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const r11 = authorizeTrackPlayback(t11_broken_yt, null, "admin_control");
assertTest("MODE 1", 11, "Broken YouTube embed with no alternative source → BLOCK", r11.authorized === false && (r11.reason === "YOUTUBE_EMBED_DISABLED" || r11.reason === "NO_STREAM_URL"));

// 12. Missing direct audio URL with no alternative source → BLOCK
const t12_missing_audio = {
  title: "Missing Audio Stream",
  audioUrl: "",
  streamUrl: "",
  playbackSources: { directAudio: { enabled: true, audioUrl: "" }, youtube: { enabled: false } }
};
const r12 = authorizeTrackPlayback(t12_missing_audio, null, "admin_control");
assertTest("MODE 1", 12, "Missing direct audio URL with no alternative source → BLOCK", r12.authorized === false && r12.reason === "NO_STREAM_URL");

// 13. Valid direct audio source → ALLOW, subject to source availability
const t13_valid_audio = {
  title: "Valid Jamendo/Archive Direct Stream",
  audioUrl: "https://archive.org/download/test/audio.mp3",
  verificationStatus: "pending",
  playbackSources: { directAudio: { enabled: true, audioUrl: "https://archive.org/download/test/audio.mp3" }, youtube: { enabled: false } }
};
const r13 = authorizeTrackPlayback(t13_valid_audio, null, "admin_control");
assertTest("MODE 1", 13, "Valid direct audio source → ALLOW", r13.authorized === true && r13.playbackMethod === "direct_cdn_stream");


// -----------------------------------------------------------------------------
// MODE 2 TESTS (1 through 7)
// -----------------------------------------------------------------------------
console.log("\n--------------------------------------------------------------------------------");
console.log("MODE 2 (auto_licensing) TESTS (7 SCENARIOS)");
console.log("--------------------------------------------------------------------------------");

// 1. Verified and authorized song → ALLOW
const m2_t1_verified = {
  title: "Verified Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  sourceUrl: "https://youtube.com/watch?v=dQw4w9WgXcQ",
  verificationStatus: "verified",
  playbackPermitted: true,
  permittedStreamingMethod: "official_youtube_embed",
  adminPlaybackEnabled: true,
  embeddable: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" }, directAudio: { enabled: false } }
};
const m2_r1 = authorizeTrackPlayback(m2_t1_verified, null, "auto_licensing");
assertTest("MODE 2", 1, "Verified and authorized song → ALLOW", m2_r1.authorized === true && m2_r1.playbackMethod === "official_youtube_embed");

// 2. Unverified song → BLOCK
const m2_t2_unverified = {
  title: "Unverified Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  verificationStatus: "unverified",
  adminPlaybackEnabled: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" } }
};
const m2_r2 = authorizeTrackPlayback(m2_t2_unverified, null, "auto_licensing");
assertTest("MODE 2", 2, "Unverified song → BLOCK", m2_r2.authorized === false && m2_r2.reason === "UNVERIFIED");

// 3. Pending song → BLOCK
const m2_t3_pending = {
  title: "Pending Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  verificationStatus: "pending",
  adminPlaybackEnabled: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" } }
};
const m2_r3 = authorizeTrackPlayback(m2_t3_pending, null, "auto_licensing");
assertTest("MODE 2", 3, "Pending song → BLOCK", m2_r3.authorized === false && m2_r3.reason === "PENDING_LICENSING_REVIEW");

// 4. Pending label clearance → BLOCK
const m2_t4_pending_label = {
  title: "Pending Label Clearance",
  youtubeVideoId: "dQw4w9WgXcQ",
  licensingClassification: "PENDING_LABEL_CLEARANCE",
  verificationStatus: "pending",
  adminPlaybackEnabled: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" } }
};
const m2_r4 = authorizeTrackPlayback(m2_t4_pending_label, null, "auto_licensing");
assertTest("MODE 2", 4, "Pending label clearance → BLOCK", m2_r4.authorized === false && m2_r4.reason === "PENDING_LICENSING_REVIEW");

// 5. Incomplete provenance → BLOCK
const m2_t5_incomplete = {
  title: "Incomplete Provenance",
  youtubeVideoId: "dQw4w9WgXcQ",
  licensingClassification: "INCOMPLETE_PROVENANCE",
  verificationStatus: "unverified",
  adminPlaybackEnabled: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" } }
};
const m2_r5 = authorizeTrackPlayback(m2_t5_incomplete, null, "auto_licensing");
assertTest("MODE 2", 5, "Incomplete provenance → BLOCK", m2_r5.authorized === false && (m2_r5.reason === "PENDING_LICENSING_REVIEW" || m2_r5.reason === "UNVERIFIED"));

// 6. Restricted song → BLOCK
const m2_t6_restricted = {
  title: "Restricted Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  verificationStatus: "restricted",
  adminPlaybackEnabled: true,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" } }
};
const m2_r6 = authorizeTrackPlayback(m2_t6_restricted, null, "auto_licensing");
assertTest("MODE 2", 6, "Restricted song → BLOCK", m2_r6.authorized === false && m2_r6.reason === "PLAYBACK_RESTRICTED");

// 7. Admin-disabled song → BLOCK
const m2_t7_disabled = {
  title: "Admin Disabled Song",
  youtubeVideoId: "dQw4w9WgXcQ",
  sourceUrl: "https://youtube.com/watch?v=dQw4w9WgXcQ",
  verificationStatus: "verified",
  playbackPermitted: true,
  permittedStreamingMethod: "official_youtube_embed",
  adminPlaybackEnabled: false,
  playbackSources: { youtube: { enabled: true, videoId: "dQw4w9WgXcQ" } }
};
const m2_r7 = authorizeTrackPlayback(m2_t7_disabled, null, "auto_licensing");
assertTest("MODE 2", 7, "Admin-disabled song → BLOCK", m2_r7.authorized === false && m2_r7.reason === "ADMIN_DISABLED");


// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log("\n================================================================================");
console.log("                        TEST EXECUTION SUMMARY                                  ");
console.log("================================================================================");
const passedCount = results.filter(r => r.passed).length;
console.log(`Total Tests Run:    ${results.length}`);
console.log(`Total Passed:      ${passedCount} / ${results.length}`);
console.log(`Success Rate:      ${((passedCount / results.length) * 100).toFixed(1)}%`);

if (passedCount !== results.length) {
  console.error("FAILURES DETECTED:");
  results.filter(r => !r.passed).forEach(r => console.error(` - [${r.suite} #${r.testNum}] ${r.testName}`));
  process.exit(1);
} else {
  console.log("ALL 20 TEST SCENARIOS PASSED 100%!");
  process.exit(0);
}
