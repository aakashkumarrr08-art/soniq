const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const candidatesPath = path.resolve(__dirname, '..', '..', 'SONIQ_PHASE7D_EVIDENCE.json');
const candidates = JSON.parse(fs.readFileSync(candidatesPath, 'utf-8'));

function normalize(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacritics
    .replace(/\b(feat|ft|featuring|remix|version|reprise|audio|video|official|song|from|film|ost)\b/gi, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function tokenize(str) {
  if (!str) return new Set();
  return new Set(
    String(str)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3 && !['song', 'video', 'official', 'audio', 'remix', 'reprise', 'film', 'from', 'version', 'part'].includes(w))
  );
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return intersection / union;
}

function isDistinctVersion(candidateTitle, dbTitle) {
  const normC = (candidateTitle || '').toLowerCase();
  const normD = (dbTitle || '').toLowerCase();
  
  const versionTags = ['remix', 'reprise', 'acoustic', 'sad version', 'unplugged', 'lofi', 'slowed', 'reverb', 'female version', 'male version', 'club mix', '2.0'];
  for (const tag of versionTags) {
    const cHas = normC.includes(tag);
    const dHas = normD.includes(tag);
    if ((cHas && !dHas) || (!cHas && dHas)) {
      return { isDistinct: true, versionTag: tag };
    }
  }
  return { isDistinct: false };
}

async function runAudit() {
  await mongoose.connect('mongodb://localhost:27017/vasufy');
  console.log('[AUDIT] Connected to MongoDB vasufy');

  const dbSongs = await mongoose.connection.collection('songs').find({}).toArray();
  console.log(`[AUDIT] Fetched ${dbSongs.length} total songs from MongoDB.`);

  // Build lookups
  // 1. YouTube video IDs from all sources
  const ytIdToDbSongs = new Map();
  // 2. Normalized title + artist keys
  const normKeyToDbSongs = new Map();
  // 3. Normalized titles
  const normTitleToDbSongs = new Map();

  for (const song of dbSongs) {
    // Extract video ID
    let vId = null;
    if (song.playbackSources && song.playbackSources.youtube && song.playbackSources.youtube.videoId) {
      vId = song.playbackSources.youtube.videoId;
    } else if (song.sourceProvider === 'youtube' && song.sourceId) {
      vId = song.sourceId;
    } else if (song.externalIds && song.externalIds.youtube) {
      vId = song.externalIds.youtube;
    }

    if (vId) {
      if (!ytIdToDbSongs.has(vId)) ytIdToDbSongs.set(vId, []);
      ytIdToDbSongs.get(vId).push(song);
    }

    const tNorm = normalize(song.title);
    const aNorm = normalize(song.primaryArtist || song.artist);
    const key = `${tNorm}:::${aNorm}`;

    if (key.length > 3) {
      if (!normKeyToDbSongs.has(key)) normKeyToDbSongs.set(key, []);
      normKeyToDbSongs.get(key).push(song);
    }

    if (tNorm.length > 2) {
      if (!normTitleToDbSongs.has(tNorm)) normTitleToDbSongs.set(tNorm, []);
      normTitleToDbSongs.get(tNorm).push(song);
    }
  }

  console.log(`[AUDIT] Indexed ${ytIdToDbSongs.size} distinct YouTube IDs, ${normKeyToDbSongs.size} norm keys, ${normTitleToDbSongs.size} norm titles.`);

  // Compare candidates against DB and within the batch
  const internalYt = new Map();
  const internalKeys = new Map();

  const results = {
    APPROVED: [],
    EXACT_DUPLICATE: [],
    POSSIBLE_DUPLICATE: [],
    DISTINCT_VERSION: [],
    INVALID_SOURCE: [],
    INSUFFICIENT_EVIDENCE: []
  };

  for (let idx = 0; idx < candidates.length; idx++) {
    const c = candidates[idx];
    const cVid = c.youtubeVideoId;
    const cTNorm = normalize(c.title);
    const cANorm = normalize(c.primaryArtist);
    const cKey = `${cTNorm}:::${cANorm}`;
    const cTokens = tokenize(c.title);

    // Validate source validity & embeddability
    if (!cVid || cVid.length !== 11) {
      results.INVALID_SOURCE.push({
        candidate: c,
        reason: 'INVALID_YOUTUBE_VIDEO_ID_FORMAT'
      });
      continue;
    }

    if (c.embeddability !== 'EMBED_ALLOWED' || c.videoAvailability !== 'AVAILABLE_PUBLIC') {
      results.INVALID_SOURCE.push({
        candidate: c,
        reason: 'VIDEO_NOT_PUBLIC_OR_EMBED_BLOCKED'
      });
      continue;
    }

    if (!c.releaseYear || !c.era) {
      results.INSUFFICIENT_EVIDENCE.push({
        candidate: c,
        reason: 'MISSING_RELEASE_YEAR_OR_ERA'
      });
      continue;
    }

    // Check internal batch collision
    if (internalYt.has(cVid)) {
      results.EXACT_DUPLICATE.push({
        candidate: c,
        matchType: 'INTERNAL_BATCH_YOUTUBE_ID',
        matchingSong: internalYt.get(cVid),
        reason: `Duplicate YouTube ID ${cVid} matches internal batch song ${internalYt.get(cVid).id}`
      });
      continue;
    }
    internalYt.set(cVid, c);

    if (internalKeys.has(cKey)) {
      const match = internalKeys.get(cKey);
      const vCheck = isDistinctVersion(c.title, match.title);
      if (vCheck.isDistinct) {
        // Distinct version within batch
      } else {
        results.EXACT_DUPLICATE.push({
          candidate: c,
          matchType: 'INTERNAL_BATCH_TITLE_ARTIST',
          matchingSong: match,
          reason: `Normalized title+artist matches internal batch song ${match.id} ("${match.title}" - ${match.primaryArtist})`
        });
        continue;
      }
    }
    internalKeys.set(cKey, c);

    // Check against MongoDB
    // 1. Exact YouTube ID match
    if (ytIdToDbSongs.has(cVid)) {
      const match = ytIdToDbSongs.get(cVid)[0];
      results.EXACT_DUPLICATE.push({
        candidate: c,
        matchType: 'MONGODB_EXACT_YOUTUBE_ID',
        matchingSong: match,
        reason: `Exact YouTube Video ID match: ${cVid} is already assigned to MongoDB song "${match.title}" (${match._id})`
      });
      continue;
    }

    // 2. Exact Normalized Title + Artist key match
    if (normKeyToDbSongs.has(cKey)) {
      const match = normKeyToDbSongs.get(cKey)[0];
      const vCheck = isDistinctVersion(c.title, match.title);
      if (vCheck.isDistinct) {
        results.DISTINCT_VERSION.push({
          candidate: c,
          matchingSong: match,
          versionTag: vCheck.versionTag,
          reason: `Legitimate distinct version (${vCheck.versionTag}) matching base MongoDB song "${match.title}" (${match._id})`
        });
        continue;
      } else {
        results.EXACT_DUPLICATE.push({
          candidate: c,
          matchType: 'MONGODB_EXACT_TITLE_ARTIST',
          matchingSong: match,
          reason: `Normalized title and artist matches existing MongoDB song "${match.title}" by ${match.primaryArtist || match.artist} (${match._id})`
        });
        continue;
      }
    }

    // 3. Deep heuristic check: Title token overlap + Artist token overlap
    let fuzzyMatch = null;
    let fuzzyMatchType = null;

    if (normTitleToDbSongs.has(cTNorm)) {
      const matches = normTitleToDbSongs.get(cTNorm);
      for (const m of matches) {
        const mArtist = normalize(m.primaryArtist || m.artist);
        const aTokens = tokenize(c.primaryArtist);
        const mATokens = tokenize(m.primaryArtist || m.artist);
        const aSim = jaccardSimilarity(aTokens, mATokens);
        
        if (aSim >= 0.5 || cANorm.includes(mArtist) || mArtist.includes(cANorm)) {
          const vCheck = isDistinctVersion(c.title, m.title);
          if (vCheck.isDistinct) {
            fuzzyMatch = m;
            fuzzyMatchType = 'DISTINCT_VERSION';
            break;
          } else {
            fuzzyMatch = m;
            fuzzyMatchType = 'POSSIBLE_DUPLICATE';
            break;
          }
        }
      }
    }

    if (!fuzzyMatch) {
      // Check word token overlap in titles across same language songs
      for (const song of dbSongs) {
        if (song.language !== 'Hindi') continue;
        const sTokens = tokenize(song.title);
        const titleSim = jaccardSimilarity(cTokens, sTokens);
        if (titleSim >= 0.75) {
          const aTokens = tokenize(c.primaryArtist);
          const sATokens = tokenize(song.primaryArtist || song.artist);
          const aSim = jaccardSimilarity(aTokens, sATokens);
          if (aSim >= 0.5 || normalize(c.primaryArtist) === normalize(song.primaryArtist || song.artist)) {
            const vCheck = isDistinctVersion(c.title, song.title);
            if (vCheck.isDistinct) {
              fuzzyMatch = song;
              fuzzyMatchType = 'DISTINCT_VERSION';
            } else {
              fuzzyMatch = song;
              fuzzyMatchType = 'POSSIBLE_DUPLICATE';
            }
            break;
          }
        }
      }
    }

    if (fuzzyMatch) {
      if (fuzzyMatchType === 'DISTINCT_VERSION') {
        const vCheck = isDistinctVersion(c.title, fuzzyMatch.title);
        results.DISTINCT_VERSION.push({
          candidate: c,
          matchingSong: fuzzyMatch,
          versionTag: vCheck.versionTag,
          reason: `Legitimate distinct version (${vCheck.versionTag}) matching MongoDB song "${fuzzyMatch.title}" (${fuzzyMatch._id})`
        });
      } else {
        results.POSSIBLE_DUPLICATE.push({
          candidate: c,
          matchingSong: fuzzyMatch,
          reason: `High semantic similarity with MongoDB song "${fuzzyMatch.title}" by ${fuzzyMatch.primaryArtist || fuzzyMatch.artist} (${fuzzyMatch._id})`
        });
      }
      continue;
    }

    // If passed all gates, APPROVED!
    results.APPROVED.push(c);
  }

  console.log('\n======================================================');
  console.log('AUDIT CLASSIFICATION SUMMARY:');
  console.log(`- Total Candidates: ${candidates.length}`);
  console.log(`- APPROVED: ${results.APPROVED.length}`);
  console.log(`- EXACT_DUPLICATE: ${results.EXACT_DUPLICATE.length}`);
  console.log(`- POSSIBLE_DUPLICATE: ${results.POSSIBLE_DUPLICATE.length}`);
  console.log(`- DISTINCT_VERSION: ${results.DISTINCT_VERSION.length}`);
  console.log(`- INVALID_SOURCE: ${results.INVALID_SOURCE.length}`);
  console.log(`- INSUFFICIENT_EVIDENCE: ${results.INSUFFICIENT_EVIDENCE.length}`);
  console.log('======================================================\n');

  // Verify DB state hasn't changed
  const finalTotal = await mongoose.connection.collection('songs').countDocuments();
  const finalHindi = await mongoose.connection.collection('songs').countDocuments({ language: 'Hindi' });
  console.log(`[DB VERIFICATION] Pre-count: 4474, Post-count: ${finalTotal}. Hindi: ${finalHindi}`);

  await mongoose.disconnect();

  // Write outputs
  const projectRoot = path.resolve(__dirname, '..', '..');

  // 1. APPROVED.csv
  const csvHeaders = [
    "id", "title", "primaryArtist", "featuredArtists", "albumTitle", "releaseYear",
    "era", "language", "category", "sourceProvider", "officialChannel",
    "youtubeVideoId", "videoAvailability", "embeddability", "metadataEvidence",
    "duplicateCheck", "playbackMethod", "verificationStatus", "licensingClassification"
  ];

  function csvEscape(val) {
    if (val === null || val === undefined) return '""';
    const s = Array.isArray(val) ? val.join("; ") : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  }

  const approvedRows = [csvHeaders.join(",")];
  for (const c of results.APPROVED) {
    approvedRows.push([
      csvEscape(c.id), csvEscape(c.title), csvEscape(c.primaryArtist), csvEscape(c.featuredArtists),
      csvEscape(c.albumTitle), csvEscape(c.releaseYear), csvEscape(c.era), csvEscape(c.language),
      csvEscape(c.category), csvEscape(c.sourceProvider), csvEscape(c.officialChannel),
      csvEscape(c.youtubeVideoId), csvEscape(c.videoAvailability), csvEscape(c.embeddability),
      csvEscape(c.metadataEvidence), csvEscape(c.duplicateCheck), csvEscape(c.playbackMethod),
      csvEscape(c.verificationStatus), csvEscape(c.licensingClassification)
    ].join(","));
  }
  fs.writeFileSync(path.join(projectRoot, 'SONIQ_PHASE7D1_APPROVED.csv'), approvedRows.join("\n"));

  // 2. DUPLICATES.csv
  const dupHeaders = [
    "candidateId", "candidateTitle", "candidateArtist", "candidateYoutubeId",
    "matchType", "mongoSongId", "mongoSongTitle", "mongoSongArtist", "mongoYoutubeId", "reason"
  ];
  const dupRows = [dupHeaders.join(",")];
  for (const d of results.EXACT_DUPLICATE) {
    const m = d.matchingSong || {};
    let mYt = '';
    if (m.playbackSources && m.playbackSources.youtube) mYt = m.playbackSources.youtube.videoId;
    else if (m.youtubeVideoId) mYt = m.youtubeVideoId;
    
    dupRows.push([
      csvEscape(d.candidate.id), csvEscape(d.candidate.title), csvEscape(d.candidate.primaryArtist),
      csvEscape(d.candidate.youtubeVideoId), csvEscape(d.matchType), csvEscape(m._id || m.id),
      csvEscape(m.title), csvEscape(m.primaryArtist || m.artist), csvEscape(mYt), csvEscape(d.reason)
    ].join(","));
  }
  fs.writeFileSync(path.join(projectRoot, 'SONIQ_PHASE7D1_DUPLICATES.csv'), dupRows.join("\n"));

  // 3. POSSIBLE_DUPLICATES.csv
  const posHeaders = [
    "candidateId", "candidateTitle", "candidateArtist", "candidateYoutubeId",
    "mongoSongId", "mongoSongTitle", "mongoSongArtist", "mongoYoutubeId", "reason"
  ];
  const posRows = [posHeaders.join(",")];
  for (const p of results.POSSIBLE_DUPLICATE) {
    const m = p.matchingSong || {};
    let mYt = '';
    if (m.playbackSources && m.playbackSources.youtube) mYt = m.playbackSources.youtube.videoId;
    posRows.push([
      csvEscape(p.candidate.id), csvEscape(p.candidate.title), csvEscape(p.candidate.primaryArtist),
      csvEscape(p.candidate.youtubeVideoId), csvEscape(m._id), csvEscape(m.title),
      csvEscape(m.primaryArtist || m.artist), csvEscape(mYt), csvEscape(p.reason)
    ].join(","));
  }
  fs.writeFileSync(path.join(projectRoot, 'SONIQ_PHASE7D1_POSSIBLE_DUPLICATES.csv'), posRows.join("\n"));

  // 4. INVALID.csv
  const invHeaders = ["candidateId", "candidateTitle", "candidateArtist", "candidateYoutubeId", "classification", "reason"];
  const invRows = [invHeaders.join(",")];
  for (const inv of results.INVALID_SOURCE) {
    invRows.push([
      csvEscape(inv.candidate.id), csvEscape(inv.candidate.title), csvEscape(inv.candidate.primaryArtist),
      csvEscape(inv.candidate.youtubeVideoId), csvEscape('INVALID_SOURCE'), csvEscape(inv.reason)
    ].join(","));
  }
  for (const ins of results.INSUFFICIENT_EVIDENCE) {
    invRows.push([
      csvEscape(ins.candidate.id), csvEscape(ins.candidate.title), csvEscape(ins.candidate.primaryArtist),
      csvEscape(ins.candidate.youtubeVideoId), csvEscape('INSUFFICIENT_EVIDENCE'), csvEscape(ins.reason)
    ].join(","));
  }
  fs.writeFileSync(path.join(projectRoot, 'SONIQ_PHASE7D1_INVALID.csv'), invRows.join("\n"));

  // Save full audit state
  fs.writeFileSync(path.join(__dirname, 'audit_results.json'), JSON.stringify(results, null, 2));
  console.log('[OUTPUT] Generated all Phase 7D.1 CSV files and audit_results.json.');
}

runAudit().catch(err => {
  console.error('FATAL AUDIT ERROR:', err);
  process.exit(1);
});
