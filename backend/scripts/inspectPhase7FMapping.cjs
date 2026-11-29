const fs = require('fs');
const path = require('path');

const csvPath = path.resolve(__dirname, '..', '..', 'SONIQ_PHASE7D2_FINAL_APPROVED.csv');
const rawCsv = fs.readFileSync(csvPath, 'utf-8').trim().split('\n');

function parseCSVLine(line) {
  return line.match(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g).map(m => m.replace(/^,/, '').replace(/^"(.*)"$/, '$1').replace(/""/g, '"'));
}

const sample = parseCSVLine(rawCsv[1]);

console.log("=== SAMPLE RECORD MAPPING ===");
console.log("Candidate ID:", sample[0]);
console.log("Title:", sample[1]);
console.log("Artist:", sample[2]);
console.log("Album:", sample[4]);
console.log("Year:", sample[5]);
console.log("Era:", sample[6]);
console.log("Channel:", sample[10]);
console.log("Video ID:", sample[11]);
console.log("Embeddability:", sample[13]);
console.log("Licensing:", sample[18]);

const mappedDoc = {
  title: sample[1],
  artist: sample[2],
  primaryArtist: sample[2],
  featuredArtists: sample[3] ? sample[3].split(';').map(s => s.trim()) : [],
  album: null,
  albumTitle: sample[4] || 'Single',
  releaseYear: parseInt(sample[5], 10),
  era: sample[6],
  language: 'Hindi',
  genre: 'Bollywood',
  duration: 0,
  audioUrl: `https://www.youtube.com/watch?v=${sample[11]}`,
  youtubeVideoId: sample[11],
  sourceProvider: 'youtube_official',
  sourceId: sample[11],
  verificationStatus: 'verified',
  licensingClassification: 'PENDING_LABEL_CLEARANCE',
  rightsStatus: 'pending',
  playbackSources: {
    youtube: {
      enabled: true,
      videoId: sample[11],
      channel: sample[10],
      playbackMode: 'iframe_player',
      status: 'available'
    },
    directAudio: {
      enabled: false,
      audioUrl: null,
      status: 'unavailable',
      errorMessage: 'YOUTUBE_EMBED_ONLY_NO_DIRECT_AUDIO_EXTRACTION'
    },
    preferredSource: 'youtube'
  },
  importBatch: 'PHASE7_BATCH_326',
  importPhase: 'Phase 7F',
  importedAt: new Date()
};

console.log("\nProposed MongoDB Document Schema Check:\n", JSON.stringify(mappedDoc, null, 2));
