const fs = require('fs');
const path = require('path');
const https = require('https');

const evidencePath = path.resolve(__dirname, '..', '..', 'SONIQ_PHASE7D_EVIDENCE.json');
const csvPath = path.resolve(__dirname, '..', '..', 'SONIQ_PHASE7D_CANDIDATES.csv');
const exclusions = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_exclusions.json'), 'utf-8'));

const existingYtIds = new Set(exclusions.youtubeVideoIds);
const existingNormKeys = new Set(exclusions.normKeys);

const currentEvidence = JSON.parse(fs.readFileSync(evidencePath, 'utf-8'));
currentEvidence.forEach(c => {
  existingYtIds.add(c.youtubeVideoId);
  const k = `${c.title.toLowerCase().replace(/[^a-z0-9]/g, '')}:::${c.primaryArtist.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  existingNormKeys.add(k);
});

console.log(`Current evidence count: ${currentEvidence.length}. Deficit: ${500 - currentEvidence.length}`);

const additionalSeeds = [
  { title: "Raanjhana Ve", artist: "Antara Mitra", album: "Raanjhana Ve", year: 2020, category: "Indipop" },
  { title: "Jitni Dafa", artist: "Yasser Desai", album: "Jitni Dafa", year: 2020, category: "Indipop" },
  { title: "Sun Le Zara", artist: "Arijit Singh", album: "1921", year: 2020, category: "Bollywood" },
  { title: "Dil Chahe", artist: "Armaan Malik", album: "Dil Chahe", year: 2021, category: "Indipop" },
  { title: "Main Marjawangi", artist: "Neha Kakkar", album: "Velle", year: 2021, category: "Bollywood" },
  { title: "Shukriya", artist: "Arijit Singh", album: "Sadak 2", year: 2020, category: "Bollywood" },
  { title: "Tum Se Hi", artist: "Ankit Tiwari", album: "Sadak 2", year: 2020, category: "Bollywood" },
  { title: "Dil Ki Purani Sadak", artist: "KK", album: "Sadak 2", year: 2020, category: "Bollywood" },
  { title: "Ishq Kamaal", artist: "Javed Ali", album: "Sadak 2", year: 2020, category: "Bollywood" },
  { title: "Aabaad Barbaad", artist: "Arijit Singh", album: "Ludo", year: 2020, category: "Bollywood" },
  { title: "Hardum Humdum", artist: "Arijit Singh", album: "Ludo", year: 2020, category: "Bollywood" },
  { title: "Meri Tum Ho", artist: "Jubin Nautiyal", album: "Ludo", year: 2020, category: "Bollywood" },
  { title: "Humdum Hardum", artist: "Arijit Singh", album: "Ludo", year: 2020, category: "Bollywood" },
  { title: "Rang Dariya", artist: "Yasser Desai", album: "Chehre", year: 2021, category: "Bollywood" },
  { title: "Raataan Kangan", artist: "Asees Kaur", album: "Raataan Kangan", year: 2021, category: "Indipop" },
  { title: "Chamba", artist: "Mohit Chauhan", album: "Chamba", year: 2021, category: "Indipop" },
  { title: "Muskurahat", artist: "Arijit Singh", album: "Gangubai Kathiawadi", year: 2022, category: "Bollywood" },
  { title: "Shikayat", artist: "Archana Gore", album: "Gangubai Kathiawadi", year: 2022, category: "Bollywood" },
  { title: "Meri Jaan", artist: "Neeti Mohan", album: "Gangubai Kathiawadi", year: 2022, category: "Bollywood" },
  { title: "Jab Saiyaan", artist: "Shreya Ghoshal", album: "Gangubai Kathiawadi", year: 2022, category: "Bollywood" },
  { title: "Suno", artist: "Arijit Singh", album: "Doctor G", year: 2022, category: "Bollywood" },
  { title: "Dil Dhak Dhak Karta Hai", artist: "Raj Barman", album: "Doctor G", year: 2022, category: "Bollywood" },
  { title: "Har Har Shambhu Shiv Mahadeva", artist: "Jeetu Sharma", album: "Har Har Shambhu", year: 2022, category: "Devotional" },
  { title: "Naseeb Se", artist: "Vishal Mishra", album: "Satyaprem Ki Katha", year: 2023, category: "Bollywood" },
  { title: "Aaj Ke Baad", artist: "Manan Bhardwaj", album: "Satyaprem Ki Katha", year: 2023, category: "Bollywood" },
  { title: "Gujju Pataka", artist: "Meet Bros", album: "Satyaprem Ki Katha", year: 2023, category: "Bollywood" },
  { title: "Sun Sajni", artist: "Meet Bros", album: "Satyaprem Ki Katha", year: 2023, category: "Bollywood" },
  { title: "Pasoori Nu", artist: "Arijit Singh", album: "Satyaprem Ki Katha", year: 2023, category: "Bollywood" },
  { title: "Le Aaunga", artist: "Arijit Singh", album: "Satyaprem Ki Katha", year: 2023, category: "Bollywood" },
  { title: "Chaleya Hindi", artist: "Arijit Singh", album: "Jawan", year: 2023, category: "Bollywood" },
  { title: "Faraatta", artist: "Arijit Singh", album: "Jawan", year: 2023, category: "Bollywood" },
  { title: "Aaradhya Hindi", artist: "Sid Sriram", album: "Kushi", year: 2023, category: "Bollywood" },
  { title: "Tu Hai Kahan", artist: "AUR", album: "Tu Hai Kahan", year: 2023, category: "Indipop" },
  { title: "Guli Mata Hindi", artist: "Saad Lamjarred", album: "Guli Mata", year: 2023, category: "Indipop" },
  { title: "Akhiyaan Gulaab", artist: "Mitraz", album: "Teri Baaton Mein Aisa Uljha Jiya", year: 2024, category: "Bollywood" },
  { title: "Teri Baaton Mein Aisa Uljha Jiya Title Track", artist: "Raghav", album: "Teri Baaton Mein Aisa Uljha Jiya", year: 2024, category: "Bollywood" },
  { title: "Laal Peeli Akhiyaan", artist: "Romy", album: "Teri Baaton Mein Aisa Uljha Jiya", year: 2024, category: "Bollywood" },
  { title: "Tum Se", artist: "Sachin-Jigar", album: "Teri Baaton Mein Aisa Uljha Jiya", year: 2024, category: "Bollywood" },
  { title: "Oonchi Oonchi Deewarein", artist: "Arijit Singh", album: "Yaariyan 2", year: 2023, category: "Bollywood" },
  { title: "Saure Ghar", artist: "Vishal Mishra", album: "Yaariyan 2", year: 2023, category: "Bollywood" },
  { title: "Simroon Tera Naam", artist: "Sachet Tandon", album: "Yaariyan 2", year: 2023, category: "Bollywood" },
  { title: "Suit Patiala", artist: "Guru Randhawa", album: "Yaariyan 2", year: 2023, category: "Bollywood" }
];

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
    if (normActual.includes(w)) matchCount++;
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

async function run() {
  const needed = 500 - currentEvidence.length;
  console.log(`Searching for ${needed} additional candidates in 2020-2026...`);
  
  let added = 0;
  for (const seed of additionalSeeds) {
    if (added >= needed) break;

    const k = `${seed.title.toLowerCase().replace(/[^a-z0-9]/g, '')}:::${seed.artist.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    if (existingNormKeys.has(k)) {
      continue;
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

    for (const vid of videoIds.slice(0, 8)) {
      if (existingYtIds.has(vid)) continue;

      const oembed = await verifyVideo(vid);
      if (!oembed) continue;

      const chan = oembed.author_name || '';
      if (!isOfficialChannel(chan)) continue;
      if (!titleMatches(seed.title, oembed.title)) continue;

      const isEmbeddable = oembed.html && oembed.html.includes("<iframe");

      existingYtIds.add(vid);
      existingNormKeys.add(k);
      added++;

      const eraIdx = 177 + added;
      const padIdx = String(eraIdx).padStart(3, "0");
      const candidateId = `PHASE7D_HINDI_${seed.year}_${padIdx}`;

      const cand = {
        id: candidateId,
        title: seed.title,
        primaryArtist: seed.artist,
        featuredArtists: seed.featured || [],
        albumTitle: seed.album,
        releaseYear: seed.year,
        era: "2020-2026",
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
      };

      currentEvidence.push(cand);
      console.log(`[${177 + added}/200] [2020-2026] Accepted: "${seed.title}" - ${seed.artist} (${seed.year}) | Ch: ${chan} | Vid: ${vid}`);
      break;
    }

    await new Promise(r => setTimeout(r, 300));
  }

  console.log(`Finished supplementary search. New total candidates: ${currentEvidence.length}`);

  // Re-save files
  fs.writeFileSync(evidencePath, JSON.stringify(currentEvidence, null, 2));
  console.log(`Updated evidence at ${evidencePath}`);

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
  for (const c of currentEvidence) {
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

  fs.writeFileSync(csvPath, csvRows.join("\n"));
  console.log(`Updated CSV at ${csvPath}`);
}

run().catch(err => {
  console.error("Error in supplementary runner:", err);
  process.exit(1);
});
