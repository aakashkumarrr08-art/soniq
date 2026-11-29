import fs from "fs";
import axios from "axios";

// 1. Load manifest and exclusions
const manifest = JSON.parse(fs.readFileSync("./phase6_batch_500_manifest.json", "utf-8"));
const exclusion = JSON.parse(fs.readFileSync("./exclusion_index.json", "utf-8"));

console.log(`Auditing all ${manifest.length} records in manifest...`);

const existingVids = new Set(exclusion.youtubeVideoIds);
const existingSrcs = new Set(exclusion.sourceTrackIds);
const existingKeys = new Set(exclusion.normKeys);

// Collect all known official channels
const OFFICIAL_CHANNELS = [
  "t-series", "sonymusicindia", "sony music india", "zee music company", "yrf", "yash raj films",
  "tips official", "tips", "saregama music", "saregama", "times music", "eros now", "eros now music",
  "speed records", "svf", "vyrl originals", "desi music factory", "dmf", "warner music india",
  "ishtar music", "venus", "universal music india", "t-series apna punjab", "white hill music",
  "kailasa", "prateek kuhad", "ritviz", "king", "darshan raval", "badshah", "jubin nautiyal", 
  "arijit singh", "adnan sami", "amit trivedi", "lucky ali", "shreya ghoshal", "dr zeus",
  "jjust music", "panoramas music", "zeemusic", "tipsfilms"
];

function isOfficial(ch) {
  if (!ch) return false;
  const c = ch.toLowerCase();
  return OFFICIAL_CHANNELS.some(o => c.includes(o));
}

function getNorm(title, artist) {
  const t = String(title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const a = String(artist || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${t}:::${a}`;
}

const issues = [];
const seenVids = new Map();
const seenKeys = new Map();

for (let i = 0; i < manifest.length; i++) {
  const item = manifest[i];
  const idx = i + 1;

  // Check ID
  if (!item.youtubeVideoId || item.youtubeVideoId.length !== 11) {
    issues.push({ idx, id: item.id, title: item.title, issue: "INVALID_VIDEO_ID", details: item.youtubeVideoId });
  }

  // Check Internal Duplicate Video ID
  if (seenVids.has(item.youtubeVideoId)) {
    issues.push({ idx, id: item.id, title: item.title, issue: "INTERNAL_DUPLICATE_VIDEO_ID", details: `Same video ID as index ${seenVids.get(item.youtubeVideoId)}` });
  } else {
    seenVids.set(item.youtubeVideoId, idx);
  }

  // Check Internal Duplicate Title + Artist Key
  const k = getNorm(item.title, item.primaryArtist);
  if (seenKeys.has(k)) {
    issues.push({ idx, id: item.id, title: item.title, issue: "INTERNAL_DUPLICATE_SONG_KEY", details: `Same title+artist as index ${seenKeys.get(k)}` });
  } else {
    seenKeys.set(k, idx);
  }

  // Check Collision with existing MongoDB records
  if (existingVids.has(item.youtubeVideoId)) {
    issues.push({ idx, id: item.id, title: item.title, issue: "COLLISION_MONGODB_VIDEO_ID", details: item.youtubeVideoId });
  }
  if (existingSrcs.has(item.youtubeVideoId)) {
    issues.push({ idx, id: item.id, title: item.title, issue: "COLLISION_MONGODB_SOURCE_ID", details: item.youtubeVideoId });
  }
  if (existingKeys.has(k)) {
    issues.push({ idx, id: item.id, title: item.title, issue: "COLLISION_MONGODB_SONG_KEY", details: k });
  }

  // Check channel attribution
  if (!isOfficial(item.officialChannel)) {
    issues.push({ idx, id: item.id, title: item.title, issue: "SUSPICIOUS_CHANNEL", details: item.officialChannel });
  }

  // Check licensing classification
  if (item.licensingClassification !== "PENDING_LABEL_CLEARANCE") {
    issues.push({ idx, id: item.id, title: item.title, issue: "INVALID_LICENSING_CLASSIFICATION", details: item.licensingClassification });
  }

  // Check direct audio is disabled
  if (item.playbackSources?.directAudio?.enabled !== false) {
    issues.push({ idx, id: item.id, title: item.title, issue: "DIRECT_AUDIO_NOT_DISABLED", details: item.playbackSources?.directAudio });
  }
}

console.log(`\nAudit completed: ${issues.length} issues found.`);
if (issues.length > 0) {
  console.log("Issues breakdown:", issues);
} else {
  console.log("ALL 500 RECORDS PASSED STRUCTURAL, DEDUPLICATION, AND EXCLUSION CHECKS PERFECTLY!");
}
