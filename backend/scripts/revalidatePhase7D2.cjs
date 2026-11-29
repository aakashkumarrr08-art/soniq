const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

async function revalidate() {
  await mongoose.connect("mongodb://localhost:27017/vasufy");
  const dbSongs = await mongoose.connection.collection("songs").find({}).toArray();
  console.log("Total DB Songs loaded:", dbSongs.length);

  const dbYtIds = new Set();
  const dbNormKeys = new Set();

  function norm(s) {
    if (!s) return "";
    return String(s)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\b(feat|ft|featuring|remix|version|reprise|audio|video|official|song|from|film|ost)\b/gi, "")
      .replace(/[^a-z0-9]/g, "")
      .trim();
  }

  dbSongs.forEach(s => {
    let vid = null;
    if (s.playbackSources && s.playbackSources.youtube && s.playbackSources.youtube.videoId) vid = s.playbackSources.youtube.videoId;
    else if (s.sourceProvider === "youtube" && s.sourceId) vid = s.sourceId;
    else if (s.externalIds && s.externalIds.youtube) vid = s.externalIds.youtube;
    if (vid) dbYtIds.add(vid);

    const t = norm(s.title);
    const a = norm(s.primaryArtist || s.artist);
    if (t && a) dbNormKeys.add(`${t}:::${a}`);
  });

  console.log(`DB unique YouTube IDs: ${dbYtIds.size}, DB Norm Keys: ${dbNormKeys.size}`);

  const evidence = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../SONIQ_PHASE7D_EVIDENCE.json"), "utf-8"));
  const audit = JSON.parse(fs.readFileSync(path.resolve(__dirname, "audit_results.json"), "utf-8"));
  const approvedList = audit.APPROVED;

  console.log(`Audited APPROVED items to revalidate: ${approvedList.length}`);

  let collisions = 0;
  const batchVidDups = new Set();
  const batchKeyDups = new Set();

  for (const c of approvedList) {
    const vid = c.youtubeVideoId;
    const k = `${norm(c.title)}:::${norm(c.primaryArtist)}`;

    if (dbYtIds.has(vid)) {
      console.error(`COLLISION on YouTube ID: ${vid} (${c.id} - ${c.title})`);
      collisions++;
    }

    if (dbNormKeys.has(k)) {
      console.error(`COLLISION on Norm Key: ${k} (${c.id} - ${c.title} by ${c.primaryArtist})`);
      collisions++;
    }

    if (batchVidDups.has(vid)) {
      console.error(`BATCH DUPLICATE on YouTube ID: ${vid} (${c.id})`);
      collisions++;
    }
    batchVidDups.add(vid);

    if (batchKeyDups.has(k)) {
      console.error(`BATCH DUPLICATE on Norm Key: ${k} (${c.id})`);
      collisions++;
    }
    batchKeyDups.add(k);

    if (!c.releaseYear || isNaN(c.releaseYear) || c.releaseYear < 2000 || c.releaseYear > 2026) {
      console.error(`INVALID YEAR: ${c.releaseYear} on ${c.id}`);
      collisions++;
    }

    if (!["2000-2009", "2010-2019", "2020-2026"].includes(c.era)) {
      console.error(`INVALID ERA: ${c.era} on ${c.id}`);
      collisions++;
    }

    if (c.embeddability !== "EMBED_ALLOWED") {
      console.error(`INVALID EMBEDDABILITY: ${c.embeddability} on ${c.id}`);
      collisions++;
    }

    if (c.licensingClassification !== "PENDING_LABEL_CLEARANCE") {
      console.error(`INVALID LICENSING STATUS: ${c.licensingClassification} on ${c.id}`);
      collisions++;
    }
  }

  console.log(`[REVALIDATION RESULT] Total collisions/errors: ${collisions}`);
  await mongoose.disconnect();
}

revalidate().catch(err => {
  console.error("Revalidation failed:", err);
  process.exit(1);
});
