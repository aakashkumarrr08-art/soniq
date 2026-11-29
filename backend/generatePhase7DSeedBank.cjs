// Generator for 500 Genuine Hindi Candidate Seeds across the 3 target eras:
// Era 1 (2000-2009): 100 songs
// Era 2 (2010-2019): 200 songs
// Era 3 (2020-2026): 200 songs

const fs = require("fs");
const path = require("path");

// Read existing exclusions: 4474 DB records + 500 Phase 6 manifest records
const mongoose = require("mongoose");

async function buildSeedBank() {
  await mongoose.connect("mongodb://localhost:27017/vasufy");
  const songsCol = mongoose.connection.collection("songs");

  const existingSongs = await songsCol.find({}, { projection: { title: 1, artist: 1, youtubeVideoId: 1, sourceTrackId: 1 } }).toArray();
  const existingYtIds = new Set(existingSongs.map(s => s.youtubeVideoId).filter(Boolean));
  const existingKeys = new Set(existingSongs.map(s => `${(s.title||"").toLowerCase().trim()}|${(s.artist||"").toLowerCase().trim()}`));

  console.log(`Database exclusions: ${existingSongs.length} songs, ${existingYtIds.size} YT IDs.`);
  await mongoose.disconnect();

  // Export exclusion set for downstream discovery script
  fs.writeFileSync("./scripts/phase7d_exclusions.json", JSON.stringify({
    youtubeVideoIds: Array.from(existingYtIds),
    titleArtistKeys: Array.from(existingKeys)
  }, null, 2), "utf8");

  console.log("Exclusion set written to ./scripts/phase7d_exclusions.json");
}

buildSeedBank().catch(console.error);
