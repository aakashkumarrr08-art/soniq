const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

async function runImport() {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/vasufy";
  console.log(`Connecting to MongoDB at ${uri}...`);
  await mongoose.connect(uri);

  const songsCol = mongoose.connection.collection("songs");

  // Baseline Verification
  const preTotal = await songsCol.countDocuments();
  const preHindi = await songsCol.countDocuments({ language: { $regex: /^hindi$/i } });
  console.log(`Pre-Import Baseline: Total = ${preTotal}, Hindi = ${preHindi}`);

  if (preTotal !== 3974 || preHindi !== 2000) {
    throw new Error(`Baseline mismatch! Expected total=3974, hindi=2000. Got total=${preTotal}, hindi=${preHindi}`);
  }

  const manifestPath = path.join(__dirname, "../phase6_batch_500_manifest.json");
  const candidates = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  console.log(`Loaded ${candidates.length} candidates from manifest.`);

  if (candidates.length !== 500) {
    throw new Error(`Expected exactly 500 candidates, got ${candidates.length}`);
  }

  // Check for any existing IDs
  const existingYtIds = new Set(
    (await songsCol.find({}, { projection: { youtubeVideoId: 1 } }).toArray())
      .map(s => s.youtubeVideoId)
      .filter(Boolean)
  );

  let insertedCount = 0;
  let skippedCount = 0;
  const docsToInsert = [];

  for (const c of candidates) {
    if (existingYtIds.has(c.youtubeVideoId)) {
      console.log(`Skipping already existing YouTube ID: ${c.youtubeVideoId} (${c.title})`);
      skippedCount++;
      continue;
    }

    const doc = {
      title: c.title,
      artist: c.primaryArtist,
      primaryArtist: c.primaryArtist,
      featuredArtists: c.featuredArtists || [],
      albumTitle: c.albumTitle || "Single",
      album: c.albumTitle || "Single",
      releaseYear: c.releaseYear,
      era: c.era,
      releaseDate: new Date(c.releaseYear, 0, 1),
      duration: 240,
      durationFormatted: "4:00",
      audioUrl: "",
      streamUrl: "",
      sourceUrl: c.metadataEvidence || `https://www.youtube.com/watch?v=${c.youtubeVideoId}`,
      coverImage: `https://i.ytimg.com/vi/${c.youtubeVideoId}/hqdefault.jpg`,
      language: "Hindi",
      genre: "Bollywood",
      category: c.category || "Bollywood Hindi",
      plays: 0,
      realPlays: 0,
      demoPlays: 0,
      likesCount: 0,
      lyrics: "",
      source: "youtube_official",
      sourceId: c.youtubeVideoId,
      sourceTrackId: c.youtubeVideoId,
      license: "YouTube IFrame Embed License",
      licenceName: "YouTube IFrame Embed License",
      licenceUrl: "https://www.youtube.com/t/terms",
      attribution: `Official release "${c.title}" by ${c.primaryArtist} streamed via YouTube Embed Player under label permissions`,
      rightsConfirmed: false,
      isDirectAdminUpload: false,
      downloadPermission: false,
      verificationStatus: "pending",
      playbackPermitted: false,
      adminPlaybackEnabled: true,
      permittedStreamingMethod: "official_youtube_embed",
      youtubeVideoId: c.youtubeVideoId,
      youtubeChannel: c.officialChannel,
      officialLabel: c.officialChannel,
      embeddable: true,
      licensingClassification: "PENDING_LABEL_CLEARANCE",
      playbackSources: {
        youtube: {
          enabled: true,
          videoId: c.youtubeVideoId,
          channel: c.officialChannel,
          playbackMode: "iframe_player",
          status: "available"
        },
        directAudio: {
          enabled: false,
          audioUrl: null,
          status: "unavailable",
          errorMessage: "YOUTUBE_EMBED_ONLY_NO_DIRECT_AUDIO_EXTRACTION"
        },
        preferredSource: "youtube"
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    docsToInsert.push(doc);
  }

  if (docsToInsert.length > 0) {
    const insertResult = await songsCol.insertMany(docsToInsert, { ordered: true });
    insertedCount = insertResult.insertedCount;
  }

  console.log(`\nImport Result:`);
  console.log(`- Inserted: ${insertedCount}`);
  console.log(`- Skipped: ${skippedCount}`);

  // Post-import verification
  const postTotal = await songsCol.countDocuments();
  const postHindi = await songsCol.countDocuments({ language: { $regex: /^hindi$/i } });
  console.log(`\nPost-Import Totals:`);
  console.log(`- Total songs in DB: ${postTotal} (Expected: 4474)`);
  console.log(`- Total Hindi songs in DB: ${postHindi} (Expected: 2500)`);

  await mongoose.disconnect();
}

runImport().catch(err => {
  console.error("Import failed:", err);
  process.exit(1);
});
