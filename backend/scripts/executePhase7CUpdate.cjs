const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

async function runUpdate() {
  const csvPath = path.join("/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY", "SONIQ_PHASE7A_METADATA_CANDIDATES.csv");
  const jsonPath = path.join("/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY", "SONIQ_PHASE7A_METADATA_EVIDENCE.json");

  const csvLines = fs.readFileSync(csvPath, "utf8").trim().split("\n").slice(1);
  const jsonItems = JSON.parse(fs.readFileSync(jsonPath, "utf8"));

  const confirmed = [];
  for (const line of csvLines) {
    if (line.includes(",\"CONFIRMED_YEAR\",")) {
      const parts = line.split("\",\"");
      const id = parts[0].replace(/^"/, "");
      const title = parts[1];
      const artist = parts[2];
      const proposedYear = parseInt(parts[7], 10);
      const proposedEra = parts[8];
      confirmed.push({ id, title, artist, proposedYear, proposedEra });
    }
  }

  if (confirmed.length !== 71) {
    throw new Error(`Expected exactly 71 records, found ${confirmed.length}`);
  }

  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/vasufy";
  console.log(`Connecting to MongoDB at ${uri}...`);
  await mongoose.connect(uri);

  const songsCol = mongoose.connection.collection("songs");

  // Invariant verification before write
  const preTotal = await songsCol.countDocuments();
  const preHindi = await songsCol.countDocuments({ language: { $regex: /^hindi$/i } });
  console.log(`Pre-update verification: Total=${preTotal}, Hindi=${preHindi}`);

  if (preTotal !== 4474 || preHindi !== 2500) {
    throw new Error("Pre-update invariant violation! Database counts drifted.");
  }

  let updatedCount = 0;
  const updateLog = [];

  for (const item of confirmed) {
    const songId = new mongoose.Types.ObjectId(item.id);
    const beforeDoc = await songsCol.findOne({ _id: songId });

    if (!beforeDoc) {
      throw new Error(`Record ${item.id} not found in database!`);
    }

    const updateRes = await songsCol.updateOne(
      { _id: songId },
      { $set: { releaseYear: item.proposedYear, era: item.proposedEra } }
    );

    if (updateRes.matchedCount !== 1) {
      throw new Error(`Failed to match record ${item.id} during update.`);
    }

    updatedCount++;
    updateLog.push({
      id: item.id,
      title: item.title,
      artist: item.artist,
      beforeReleaseYear: beforeDoc.releaseYear ?? null,
      afterReleaseYear: item.proposedYear,
      assignedEra: item.proposedEra
    });
  }

  console.log(`\nUpdate execution complete! Exactly ${updatedCount} records updated.`);

  // Write dry-run and execution log
  const logPath = path.join("/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY/backend/backups", "songs_phase7c_update_log.json");
  fs.writeFileSync(logPath, JSON.stringify(updateLog, null, 2), "utf8");
  console.log(`Execution log written to: ${logPath}`);

  // Post-update verification
  const postTotal = await songsCol.countDocuments();
  const postHindi = await songsCol.countDocuments({ language: { $regex: /^hindi$/i } });
  console.log(`\nPost-update verification: Total=${postTotal}, Hindi=${postHindi}`);

  if (postTotal !== 4474 || postHindi !== 2500) {
    throw new Error("Post-update invariant violation! Total records drifted.");
  }

  await mongoose.disconnect();
}

runUpdate().catch(err => {
  console.error("Execution failed:", err);
  process.exit(1);
});
