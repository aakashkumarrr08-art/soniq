const assert = require("assert");

async function testRegression() {
  const BASE_URL = "http://127.0.0.1:5001/api/songs";
  console.log("=== PLAYBACK & API REGRESSION TESTS ===");

  // 1. Fetch sample from each era and verify playback sources
  for (const era of ["2000-2009", "2010-2019", "2020-2026", "unknown"]) {
    const res = await fetch(`${BASE_URL}?language=Hindi&era=${era}&limit=3`);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.ok(data.data.songs.length >= 3);

    for (const s of data.data.songs) {
      assert.ok(s.isPlayable === true, `Track not playable in Mode 1: ${s.title}`);
      if (s.playbackMethod === "official_youtube_embed") {
        assert.ok(s.youtubeVideoId && s.youtubeVideoId.length === 11, `Invalid YT ID: ${s.title}`);
        assert.ok(s.audioUrl === null || s.audioUrl === "", `Audio URL not stripped: ${s.title}`);
      } else {
        assert.ok(s.audioUrl || s.streamUrl, `Direct audio missing stream: ${s.title}`);
      }
    }
    console.log(`✅ Era ${era} playback properties verified`);
  }

  // 2. Test play count increment endpoint
  const testTrackRes = await fetch(`${BASE_URL}?language=Hindi&era=2010-2019&limit=1`);
  const testTrack = (await testTrackRes.json()).data.songs[0];
  console.log(`Testing play endpoint for "${testTrack.title}" (${testTrack._id || testTrack.id})...`);
  const playRes = await fetch(`http://127.0.0.1:5001/api/songs/${testTrack._id || testTrack.id}/play`, { method: "POST" });
  assert.strictEqual(playRes.status, 200);
  console.log(`✅ Play count endpoint returned HTTP 200 OK`);

  console.log("=== ALL REGRESSION TESTS PASSED ===");
}

testRegression().catch(err => {
  console.error("Regression test error:", err);
  process.exit(1);
});
