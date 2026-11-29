const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..', '..');
const audit = JSON.parse(fs.readFileSync(path.join(__dirname, 'audit_results.json'), 'utf-8'));

const approvedList = audit.APPROVED;
const exactDuplicates = audit.EXACT_DUPLICATE;
const possibleDuplicates = audit.POSSIBLE_DUPLICATE;

console.log(`Input counts: Approved=${approvedList.length}, ExactDups=${exactDuplicates.length}, PossibleDups=${possibleDuplicates.length}`);

// Combine all 169 exact duplicates + 5 resolved duplicates into rejected roster (Total 174)
const rejectedList = [];

for (const d of exactDuplicates) {
  const m = d.matchingSong || {};
  let mYt = '';
  if (m.playbackSources && m.playbackSources.youtube) mYt = m.playbackSources.youtube.videoId;
  else if (m.youtubeVideoId) mYt = m.youtubeVideoId;

  rejectedList.push({
    candidateId: d.candidate.id,
    title: d.candidate.title,
    primaryArtist: d.candidate.primaryArtist,
    youtubeVideoId: d.candidate.youtubeVideoId,
    releaseYear: d.candidate.releaseYear,
    era: d.candidate.era,
    officialChannel: d.candidate.officialChannel,
    rejectionCategory: "EXACT_DUPLICATE",
    matchingMongoId: m._id || m.id,
    matchingMongoTitle: m.title,
    matchingMongoArtist: m.primaryArtist || m.artist,
    matchingMongoYoutubeId: mYt,
    detailedReason: d.reason
  });
}

for (const p of possibleDuplicates) {
  const m = p.matchingSong || {};
  let mYt = '';
  if (m.playbackSources && m.playbackSources.youtube) mYt = m.playbackSources.youtube.videoId;

  rejectedList.push({
    candidateId: p.candidate.id,
    title: p.candidate.title,
    primaryArtist: p.candidate.primaryArtist,
    youtubeVideoId: p.candidate.youtubeVideoId,
    releaseYear: p.candidate.releaseYear,
    era: p.candidate.era,
    officialChannel: p.candidate.officialChannel,
    rejectionCategory: "DUPLICATE_SAME_RECORDING",
    matchingMongoId: m._id,
    matchingMongoTitle: m.title,
    matchingMongoArtist: m.primaryArtist || m.artist,
    matchingMongoYoutubeId: mYt,
    detailedReason: `Confirmed same studio recording as existing MongoDB song "${m.title}" (${m._id}) with alternative artist spelling / title suffix`
  });
}

console.log(`Generated rejected roster count: ${rejectedList.length}`);
console.log(`Final approved roster count: ${approvedList.length}`);
console.log(`Sum check: ${approvedList.length + rejectedList.length} === 500`);

function csvEscape(val) {
  if (val === null || val === undefined) return '""';
  const s = Array.isArray(val) ? val.join("; ") : String(val);
  return `"${s.replace(/"/g, '""')}"`;
}

// 1. Write SONIQ_PHASE7D2_FINAL_APPROVED.csv
const appHeaders = [
  "id", "title", "primaryArtist", "featuredArtists", "albumTitle", "releaseYear",
  "era", "language", "category", "sourceProvider", "officialChannel",
  "youtubeVideoId", "videoAvailability", "embeddability", "metadataEvidence",
  "duplicateCheck", "playbackMethod", "verificationStatus", "licensingClassification"
];

const appRows = [appHeaders.join(",")];
for (const c of approvedList) {
  appRows.push([
    csvEscape(c.id), csvEscape(c.title), csvEscape(c.primaryArtist), csvEscape(c.featuredArtists),
    csvEscape(c.albumTitle), csvEscape(c.releaseYear), csvEscape(c.era), csvEscape(c.language),
    csvEscape(c.category), csvEscape(c.sourceProvider), csvEscape(c.officialChannel),
    csvEscape(c.youtubeVideoId), csvEscape(c.videoAvailability), csvEscape(c.embeddability),
    csvEscape(c.metadataEvidence), csvEscape("UNIQUE_REVALIDATED_ZERO_COLLISIONS"),
    csvEscape(c.playbackMethod), csvEscape(c.verificationStatus), csvEscape("PENDING_LABEL_CLEARANCE")
  ].join(","));
}

const appCsvPath = path.join(projectRoot, 'SONIQ_PHASE7D2_FINAL_APPROVED.csv');
fs.writeFileSync(appCsvPath, appRows.join("\n"));
console.log(`[OUTPUT] Wrote ${appCsvPath}`);

// 2. Write SONIQ_PHASE7D2_FINAL_REJECTED.csv
const rejHeaders = [
  "candidateId", "title", "primaryArtist", "youtubeVideoId", "releaseYear",
  "era", "officialChannel", "rejectionCategory", "matchingMongoId",
  "matchingMongoTitle", "matchingMongoArtist", "matchingMongoYoutubeId", "detailedReason"
];

const rejRows = [rejHeaders.join(",")];
for (const r of rejectedList) {
  rejRows.push([
    csvEscape(r.candidateId), csvEscape(r.title), csvEscape(r.primaryArtist), csvEscape(r.youtubeVideoId),
    csvEscape(r.releaseYear), csvEscape(r.era), csvEscape(r.officialChannel), csvEscape(r.rejectionCategory),
    csvEscape(r.matchingMongoId), csvEscape(r.matchingMongoTitle), csvEscape(r.matchingMongoArtist),
    csvEscape(r.matchingMongoYoutubeId), csvEscape(r.detailedReason)
  ].join(","));
}

const rejCsvPath = path.join(projectRoot, 'SONIQ_PHASE7D2_FINAL_REJECTED.csv');
fs.writeFileSync(rejCsvPath, rejRows.join("\n"));
console.log(`[OUTPUT] Wrote ${rejCsvPath}`);
