const fs = require('fs');
const path = require('path');
const https = require('https');

// Load exclusions
const exclusions = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_exclusions.json'), 'utf-8'));
const existingYtIds = new Set(exclusions.youtubeVideoIds);
const existingSrcIds = new Set(exclusions.sourceTrackIds);
const existingNormKeys = new Set(exclusions.normKeys);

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
  "jjust music", "panoramas music", "zeemusic", "tipsfilms", "anuv jain", "anirudh", "tseries",
  "sonymusicindiavevo", "yrf music", "zee music", "tips music", "ishtar bhojpuri", "t-series classics"
];

function isOfficialChannel(channelName) {
  if (!channelName) return false;
  const chan = channelName.toLowerCase();
  return OFFICIAL_CHANNELS.some(c => chan.includes(c));
}

function titleMatches(expectedTitle, oembedTitle) {
  const normExpected = expectedTitle.toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim();
  const normActual = oembedTitle.toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim();
  
  const words = normExpected.split(/\s+/).filter(w => w.length >= 3);
  if (words.length === 0) return true;
  
  let matchCount = 0;
  for (const w of words) {
    if (normActual.includes(w)) {
      matchCount++;
    }
  }
  return (matchCount / words.length) >= 0.5;
}

function fetchUrl(url, maxRedirects = 3) {
  return new Promise((resolve) => {
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      timeout: 10000
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        return fetchUrl(res.headers.location, maxRedirects - 1).then(resolve);
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ status: res.statusCode, data });
        } else {
          resolve({ status: res.statusCode, data: null });
        }
      });
    }).on('error', err => resolve({ status: 500, error: err.message, data: null }));
  });
}

async function searchYouTube(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  try {
    const res = await fetchUrl(url);
    if (!res.data) return [];
    const matches = [...res.data.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)];
    return [...new Set(matches.map(m => m[1]))];
  } catch (err) {
    return [];
  }
}

async function verifyVideo(videoId) {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const res = await fetchUrl(oembedUrl);
    if (!res.data) return null;
    return JSON.parse(res.data);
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
    await new Promise(r => setTimeout(r, 200));
  }

  if (videoIds.length === 0) {
    return { status: "REJECTED_NO_SEARCH_RESULTS" };
  }

  for (const vid of videoIds.slice(0, 8)) {
    if (existingYtIds.has(vid) || existingSrcIds.has(vid) || batchYtIds.has(vid)) {
      continue;
    }

    const oembed = await verifyVideo(vid);
    if (!oembed) continue;

    const chan = oembed.author_name || "";
    if (!isOfficialChannel(chan)) {
      continue;
    }

    if (!titleMatches(seed.title, oembed.title)) {
      continue;
    }

    const isEmbeddable = oembed.html && oembed.html.includes("<iframe");

    // Success
    batchYtIds.add(vid);
    batchNormKeys.add(k);

    const padIdx = String(indexInEra).padStart(3, "0");
    const candidateId = `PHASE7D_HINDI_${seed.year}_${padIdx}`;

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
  
  for (let i = 0; i < seeds.length && accepted.length < targetCount; i++) {
    const seed = seeds[i];
    const res = await resolveCandidate(seed, eraTag, accepted.length + 1);
    if (res.status === "SUCCESS") {
      accepted.push(res.candidate);
      console.log(`[${accepted.length}/${targetCount}] [${eraTag}] Accepted: "${seed.title}" - ${seed.artist} (${seed.year}) | Ch: ${res.candidate.officialChannel} | Vid: ${res.candidate.youtubeVideoId}`);
    } else {
      console.log(`[SKIP] [${eraTag}] "${seed.title}": ${res.status}`);
    }
    // Respectful 300ms pacing between seed lookups
    await new Promise(r => setTimeout(r, 300));
  }

  console.log(`\n[ERA SUMMARY] ${eraTag} completed with ${accepted.length} accepted candidates (Target was ${targetCount}).`);
  return accepted;
}

async function main() {
  const e1Seeds = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_era1_seeds.json')));
  const e2Seeds = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_era2_seeds.json')));
  const e3Seeds = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_era3_seeds.json')));

  const t0 = Date.now();

  const era1 = await processEra(e1Seeds, "2000-2009", 100);
  const era2 = await processEra(e2Seeds, "2010-2019", 200);
  const era3 = await processEra(e3Seeds, "2020-2026", 200);

  const allCandidates = [...era1, ...era2, ...era3];
  console.log(`\n======================================================`);
  console.log(`TOTAL DISCOVERED & VERIFIED CANDIDATES: ${allCandidates.length}`);
  console.log(`Era 1 (2000-2009): ${era1.length}/100`);
  console.log(`Era 2 (2010-2019): ${era2.length}/200`);
  console.log(`Era 3 (2020-2026): ${era3.length}/200`);
  console.log(`Total time: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`======================================================`);

  // Write files
  const projectRoot = path.resolve(__dirname, '..', '..');
  
  // 1. Evidence JSON
  const evidencePath = path.join(projectRoot, 'SONIQ_PHASE7D_EVIDENCE.json');
  fs.writeFileSync(evidencePath, JSON.stringify(allCandidates, null, 2));
  console.log(`[OUTPUT] Wrote evidence to ${evidencePath}`);

  // 2. CSV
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

  function csvEscape(val) {
    if (val === null || val === undefined) return '""';
    const s = Array.isArray(val) ? val.join("; ") : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  }

  const csvRows = [csvHeaders.join(",")];
  for (const c of allCandidates) {
    const row = [
      csvEscape(c.id),
      csvEscape(c.title),
      csvEscape(c.primaryArtist),
      csvEscape(c.featuredArtists),
      csvEscape(c.albumTitle),
      csvEscape(c.releaseYear),
      csvEscape(c.era),
      csvEscape(c.language),
      csvEscape(c.category),
      csvEscape(c.sourceProvider),
      csvEscape(c.officialChannel),
      csvEscape(c.youtubeVideoId),
      csvEscape(c.videoAvailability),
      csvEscape(c.embeddability),
      csvEscape(c.metadataEvidence),
      csvEscape(c.duplicateCheck),
      csvEscape(c.playbackMethod),
      csvEscape(c.verificationStatus),
      csvEscape(c.licensingClassification)
    ];
    csvRows.push(row.join(","));
  }

  const csvPath = path.join(projectRoot, 'SONIQ_PHASE7D_CANDIDATES.csv');
  fs.writeFileSync(csvPath, csvRows.join("\n"));
  console.log(`[OUTPUT] Wrote candidates CSV to ${csvPath}`);
}

main().catch(err => {
  console.error("FATAL ERROR in Phase 7D Discovery:", err);
  process.exit(1);
});
