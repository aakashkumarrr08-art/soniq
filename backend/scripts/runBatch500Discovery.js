import axios from "axios";
import fs from "fs";
import { era1Seeds } from "./era1Seeds.js";
import { era2Seeds } from "./era2Seeds.js";
import { era3Seeds } from "./era3Seeds.js";
import { titleMatches } from "./matcher.js";

// Load exclusion index
const exclusionIndex = JSON.parse(fs.readFileSync("./exclusion_index.json", "utf-8"));
const existingYtIds = new Set(exclusionIndex.youtubeVideoIds);
const existingSrcIds = new Set(exclusionIndex.sourceTrackIds);
const existingNormKeys = new Set(exclusionIndex.normKeys);

console.log(`[INIT] Loaded MongoDB exclusions: ${existingYtIds.size} YouTube IDs, ${existingSrcIds.size} Source IDs, ${existingNormKeys.size} Norm Keys.`);

const batchYtIds = new Set();
const batchNormKeys = new Set();

function getNormKey(title, artist) {
  const t = String(title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const a = String(artist || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${t}:::${a}`;
}

const OFFICIAL_CHANNELS = [
  "t-series", "sonymusicindia", "sony music india", "zee music company", "yrf", "yash raj films",
  "tips official", "tips", "saregama music", "saregama", "times music", "eros now", "eros now music",
  "speed records", "svf", "vyrl originals", "desi music factory", "dmf", "warner music india",
  "ishtar music", "venus", "universal music india", "t-series apna punjab", "white hill music",
  "kailasa", "prateek kuhad", "ritviz", "king", "darshan raval", "badshah", "jubin nautiyal", 
  "arijit singh", "adnan sami", "amit trivedi", "lucky ali", "shreya ghoshal", "dr zeus",
  "jjust music", "panoramas music", "zeemusic", "tipsfilms", "tips official"
];

function isOfficialChannel(channelName) {
  if (!channelName) return false;
  const chan = channelName.toLowerCase();
  return OFFICIAL_CHANNELS.some(c => chan.includes(c));
}

async function searchYouTube(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  try {
    const res = await axios.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9"
      },
      timeout: 10000
    });
    const matches = [...res.data.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)];
    return [...new Set(matches.map(m => m[1]))];
  } catch (err) {
    return [];
  }
}

async function verifyVideo(videoId) {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const res = await axios.get(oembedUrl, { timeout: 6000 });
    return res.data;
  } catch (err) {
    return null;
  }
}

async function resolveCandidate(seed, eraTag, indexInEra) {
  const k = getNormKey(seed.title, seed.artist);
  if (existingNormKeys.has(k) || batchNormKeys.has(k)) {
    return { status: "REJECTED_DUPLICATE_KEY", reason: "Matches existing database song or batch key" };
  }

  const queries = [
    `"${seed.title}" "${seed.album}" official`,
    `${seed.title} ${seed.artist} official video`,
    `${seed.title} ${seed.album} song`
  ];

  let videoIds = [];
  for (const q of queries) {
    videoIds = await searchYouTube(q);
    if (videoIds.length > 0) break;
  }

  if (videoIds.length === 0) {
    return { status: "REJECTED_NO_SEARCH_RESULTS" };
  }

  for (const vid of videoIds.slice(0, 6)) {
    if (existingYtIds.has(vid) || existingSrcIds.has(vid) || batchYtIds.has(vid)) {
      continue;
    }

    const oembed = await verifyVideo(vid);
    if (!oembed) continue;

    // Check if channel is an official label or artist channel
    const chan = oembed.author_name || "";
    if (!isOfficialChannel(chan)) {
      continue;
    }

    // Verify title matches reasonably
    if (!titleMatches(seed.title, oembed.title)) {
      continue;
    }

    // Embeddable check
    const isEmbeddable = oembed.html && oembed.html.includes("<iframe");

    // Success!
    batchYtIds.add(vid);
    batchNormKeys.add(k);

    const padIdx = String(indexInEra).padStart(3, "0");
    const candidateId = `PHASE6_HINDI_${seed.year}_${padIdx}`;

    return {
      status: "SUCCESS",
      candidate: {
        id: candidateId,
        title: seed.title,
        primaryArtist: seed.artist,
        featuredArtists: seed.featured || [],
        albumTitle: seed.album,
        releaseYear: seed.year,
        era: eraTag,
        language: "Hindi",
        category: seed.category,
        sourceProvider: "youtube_official",
        officialChannel: chan,
        youtubeVideoId: vid,
        videoAvailability: "AVAILABLE_PUBLIC",
        embeddability: isEmbeddable ? "EMBED_ALLOWED" : "EMBED_BLOCKED",
        metadataEvidence: `https://www.youtube.com/watch?v=${vid}`,
        duplicateCheck: "UNIQUE_VERIFIED",
        playbackMethod: "official_youtube_embed",
        verificationStatus: "VERIFIED_CANDIDATE",
        licensingClassification: "PENDING_LABEL_CLEARANCE",
        playbackSources: {
          youtube: {
            enabled: true,
            videoId: vid,
            channel: chan,
            playbackMode: "iframe_player"
          },
          directAudio: {
            enabled: false,
            reason: "YOUTUBE_EMBED_ONLY_NO_DIRECT_AUDIO_EXTRACTION"
          }
        }
      }
    };
  }

  return { status: "REJECTED_NO_OFFICIAL_EMBED_FOUND" };
}

async function processEra(seeds, eraTag, targetCount) {
  console.log(`\n======================================================`);
  console.log(`[ERA] Starting discovery for ${eraTag} (Target: ${targetCount})`);
  console.log(`======================================================`);
  
  const accepted = [];
  const BATCH_SIZE = 6;

  for (let i = 0; i < seeds.length && accepted.length < targetCount; i += BATCH_SIZE) {
    const chunk = seeds.slice(i, i + BATCH_SIZE);
    const promises = chunk.map(seed => resolveCandidate(seed, eraTag, accepted.length + 1));
    const results = await Promise.all(promises);

    for (let j = 0; j < results.length && accepted.length < targetCount; j++) {
      const res = results[j];
      const seed = chunk[j];
      if (res.status === "SUCCESS") {
        accepted.push(res.candidate);
        console.log(`[${accepted.length}/${targetCount}] [${eraTag}] Accepted: "${seed.title}" - ${seed.artist} (${seed.year}) | Ch: ${res.candidate.officialChannel} | Vid: ${res.candidate.youtubeVideoId}`);
      } else {
        console.log(`[SKIP] [${eraTag}] "${seed.title}": ${res.status}`);
      }
    }

    // Courteous pause between batches
    await new Promise(r => setTimeout(r, 100));
  }

  console.log(`\n[ERA SUMMARY] ${eraTag} completed with ${accepted.length} accepted candidates (Target was ${targetCount}).`);
  return accepted;
}

async function run() {
  const t0 = Date.now();

  const era1Accepted = await processEra(era1Seeds, "2000-2009", 165);
  const era2Accepted = await processEra(era2Seeds, "2010-2019", 170);
  const era3Accepted = await processEra(era3Seeds, "2020-2026", 165);

  const allCandidates = [...era1Accepted, ...era2Accepted, ...era3Accepted];
  console.log(`\n======================================================`);
  console.log(`[TOTAL DISCOVERED] Total Candidates: ${allCandidates.length} / 500`);
  console.log(`Era 1 (2000-2009): ${era1Accepted.length} / 165`);
  console.log(`Era 2 (2010-2019): ${era2Accepted.length} / 170`);
  console.log(`Era 3 (2020-2026): ${era3Accepted.length} / 165`);
  console.log(`======================================================`);

  // Write JSON Manifest
  const jsonPath = "./phase6_batch_500_manifest.json";
  fs.writeFileSync(jsonPath, JSON.stringify(allCandidates, null, 2), "utf-8");
  console.log(`[SAVED] JSON manifest written to ${jsonPath} (${(fs.statSync(jsonPath).size / 1024).toFixed(1)} KB)`);

  // Write CSV Manifest
  const csvHeaders = [
    "id",
    "title",
    "primaryArtist",
    "featuredArtists",
    "albumTitle",
    "releaseYear",
    "era",
    "language",
    "category",
    "sourceProvider",
    "officialChannel",
    "youtubeVideoId",
    "videoAvailability",
    "embeddability",
    "metadataEvidence",
    "duplicateCheck",
    "playbackMethod",
    "verificationStatus",
    "licensingClassification"
  ];

  function escapeCsv(val) {
    if (val === null || val === undefined) return "";
    let str = Array.isArray(val) ? val.join("; ") : String(val);
    if (str.includes(",") || str.includes("\"") || str.includes("\n")) {
      str = `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  const csvRows = [
    csvHeaders.join(","),
    ...allCandidates.map(c => csvHeaders.map(h => escapeCsv(c[h])).join(","))
  ];

  const csvPath = "./phase6_batch_500_manifest.csv";
  fs.writeFileSync(csvPath, csvRows.join("\n"), "utf-8");
  console.log(`[SAVED] CSV manifest written to ${csvPath} (${(fs.statSync(csvPath).size / 1024).toFixed(1)} KB)`);

  console.log(`[DONE] Finished in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
}

run().catch(err => {
  console.error("Fatal error:", err);
});
