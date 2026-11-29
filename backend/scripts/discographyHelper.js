import axios from "axios";
import fs from "fs";

// Load exclusion index from MongoDB
const exclusionIndex = JSON.parse(fs.readFileSync("./exclusion_index.json", "utf-8"));
const existingYtIds = new Set(exclusionIndex.youtubeVideoIds);
const existingSrcIds = new Set(exclusionIndex.sourceTrackIds);
const existingNormKeys = new Set(exclusionIndex.normKeys);

console.log(`Loaded ${existingYtIds.size} existing YouTube IDs and ${existingNormKeys.size} existing normalized keys.`);

export function getNormKey(title, artist) {
  const t = String(title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const a = String(artist || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${t}:::${a}`;
}

export function isExcluded(videoId, title, artist) {
  if (videoId && (existingYtIds.has(videoId) || existingSrcIds.has(videoId))) return true;
  const k = getNormKey(title, artist);
  if (existingNormKeys.has(k)) return true;
  return false;
}
