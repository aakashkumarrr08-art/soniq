import mongoose from 'mongoose';
import { Song } from '../models/Song.js';
import { Artist } from '../models/Artist.js';
import { Album } from '../models/Album.js';
import { SyncLog } from '../models/SyncLog.js';
import { getAdapter } from './adapters/index.js';

/**
 * Escapes regex special characters to prevent ReDoS and regex syntax errors.
 */
export function escapeRegex(string) {
  if (!string || typeof string !== 'string') return '';
  return string.replace(/[.*+?^${}()|[\]\\]/g, (match) => '\\' + match);
}
/**
 * Normalizes title or artist strings for robust cross-provider deduplication:
 * - Lowercases and trims whitespace.
 * - Strips bracketed release metadata: [ca200], (Remastered), (LP), [Live], (Official Audio), (feat. XYZ)
 * - Strips non-alphanumeric punctuation.
 * - Collapses repeated whitespace.
 */
export function normalizeStringForMatching(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\([^\)]*\)/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resolves or creates Artist and Album records atomically and idempotently.
 * - Non-conflicting atomic Artist upsert ($setOnInsert + $addToSet for genres).
 * - New imported artists default to verified: false.
 * - Existing curated artist verification is never overwritten.
 * - Idempotent Album upsert preserving unknown release dates as null.
 */
export async function resolveArtistAndAlbum(trackMetadata) {
  const artistName = (trackMetadata.artist || 'Unknown Artist').trim();
  const validGenres = trackMetadata.genre ? [trackMetadata.genre.trim()] : [];

  // 1. Atomic Non-Conflicting Artist Upsert
  // Path 'genres' is ONLY updated via $addToSet, eliminating MongoDB operator conflict
  const artist = await Artist.findOneAndUpdate(
    { name: new RegExp('^' + escapeRegex(artistName) + '$', 'i') },
    {
      $setOnInsert: {
        name: artistName,
        verified: false, // Strict invariant: imported artists default to unverified
        monthlyListeners: 0,
        bio: `Artist profile for ${artistName} on VASUFY.`,
        image:
          trackMetadata.coverImage ||
          'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
      },
      ...(validGenres.length > 0
        ? { $addToSet: { genres: { $each: validGenres } } }
        : {}),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // 2. Idempotent Album Upsert
  const albumTitle = (trackMetadata.albumTitle || 'Single').trim();
  const releaseDate =
    trackMetadata.releaseDate instanceof Date && !isNaN(trackMetadata.releaseDate.getTime())
      ? trackMetadata.releaseDate
      : null;

  const album = await Album.findOneAndUpdate(
    {
      title: new RegExp('^' + escapeRegex(albumTitle) + '$', 'i'),
      artist: new RegExp('^' + escapeRegex(artistName) + '$', 'i'),
    },
    {
      $setOnInsert: {
        title: albumTitle,
        artist: artistName,
        artistId: artist._id,
        coverImage:
          trackMetadata.coverImage ||
          'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
        releaseDate, // Invariant: Unknown release dates remain null, never fabricated
        genre: trackMetadata.genre || 'Various',
        songs: [],
        totalTracks: 0,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return { artist, album };
}

/**
 * Links an imported song to its album idempotently and maintains totalTracks invariant.
 */
export async function linkSongToAlbum(albumId, songId) {
  if (!albumId || !songId) return;

  const targetAlbumId = mongoose.Types.ObjectId.isValid(albumId)
    ? new mongoose.Types.ObjectId(albumId)
    : albumId;
  const targetSongId = mongoose.Types.ObjectId.isValid(songId)
    ? new mongoose.Types.ObjectId(songId)
    : songId;

  await Album.updateOne(
    { _id: targetAlbumId },
    [
      {
        $set: {
          songs: {
            $cond: {
              if: { $in: [targetSongId, { $ifNull: ['$songs', []] }] },
              then: { $ifNull: ['$songs', []] },
              else: { $concatArrays: [{ $ifNull: ['$songs', []] }, [targetSongId]] },
            },
          },
        },
      },
      {
        $set: {
          totalTracks: { $size: '$songs' },
        },
      },
    ]
  );
}

/**
 * Cross-Provider Deduplication Check (3-Tier):
 * 1. Exact match on source + sourceTrackId / sourceId.
 * 2. Cross-provider exact case-insensitive match on title + artist.
 * 3. Cross-provider normalized match (stripping release tags/brackets/punctuation).
 */
export async function checkDuplicateTrack(trackMetadata) {
  const source = trackMetadata.source;
  const sourceTrackId = String(trackMetadata.sourceTrackId || '').trim();

  // Tier 1: Exact Provider + Track ID Check
  if (source && sourceTrackId) {
    const exactMatch = await Song.findOne({
      source,
      $or: [{ sourceTrackId }, { sourceId: sourceTrackId }],
    });

    if (exactMatch) {
      return {
        isDuplicate: true,
        reason: 'exact_source_id',
        matchedId: exactMatch._id,
        details: `Duplicate rejected: ${source} track ID "${sourceTrackId}" already exists in catalogue (ID: ${exactMatch._id}).`,
      };
    }
  }

  // Tier 2: Exact Case-Insensitive Title + Artist Check
  const rawTitle = String(trackMetadata.title || '').trim();
  const rawArtist = String(trackMetadata.artist || '').trim();

  if (rawTitle && rawArtist) {
    const crossMatch = await Song.findOne({
      title: new RegExp('^' + escapeRegex(rawTitle) + '$', 'i'),
      artist: new RegExp('^' + escapeRegex(rawArtist) + '$', 'i'),
    });

    if (crossMatch) {
      return {
        isDuplicate: true,
        reason: 'cross_provider_title_artist',
        matchedId: crossMatch._id,
        details: `Duplicate rejected: Track "${rawTitle}" by "${rawArtist}" already exists in catalogue from source "${crossMatch.source}" (ID: ${crossMatch._id}).`,
      };
    }

    // Tier 3: Advanced Normalized Fuzzy Match (stripping bracketed release metadata & punctuation)
    const normTitle = normalizeStringForMatching(rawTitle);
    const normArtist = normalizeStringForMatching(rawArtist);

    if (normTitle && normArtist) {
      const searchPrefix = normTitle.slice(0, Math.min(normTitle.length, 12));
      const candidates = await Song.find({
        title: new RegExp(escapeRegex(searchPrefix), 'i'),
      }).select('title artist source').lean();

      for (const cand of candidates) {
        if (
          normalizeStringForMatching(cand.title) === normTitle &&
          normalizeStringForMatching(cand.artist) === normArtist
        ) {
          return {
            isDuplicate: true,
            reason: 'normalized_fuzzy_title_artist',
            matchedId: cand._id,
            details: `Duplicate rejected: Normalized title/artist ("${normTitle}" / "${normArtist}") matches existing track "${cand.title}" by "${cand.artist}" from source "${cand.source}" (ID: ${cand._id}).`,
          };
        }
      }
    }
  }

  return { isDuplicate: false };
}


/**
 * Validates, deduplicates, and ingests a single normalized track.
 */
export async function ingestSingleTrack(trackMetadata) {
  // Validate mandatory fields
  const title = String(trackMetadata.title || '').trim();
  const artistName = String(trackMetadata.artist || '').trim();
  const audioUrl = String(trackMetadata.audioUrl || '').trim();
  const sourceTrackId = String(trackMetadata.sourceTrackId || '').trim();
  const isYouTube = trackMetadata.source === 'youtube_official' || trackMetadata.permittedStreamingMethod === 'official_youtube_embed';

  if (!title || !artistName || (!audioUrl && !isYouTube) || !sourceTrackId) {
    return {
      success: false,
      skipped: true,
      reason: 'missing_mandatory_fields',
      details: 'Track rejected due to missing title, artist, audioUrl, or sourceTrackId.',
    };
  }

  // Run cross-provider deduplication check
  const dupCheck = await checkDuplicateTrack(trackMetadata);
  if (dupCheck.isDuplicate) {
    return {
      success: false,
      duplicate: true,
      reason: dupCheck.reason,
      matchedId: dupCheck.matchedId,
      details: dupCheck.details,
    };
  }

  // Resolve artist and album atomically
  const { artist, album } = await resolveArtistAndAlbum(trackMetadata);

  // Ingest song with mandatory licensing safety defaults
  const newSong = await Song.create({
    title,
    artist: artistName,
    artistId: artist._id,
    album: album._id,
    albumTitle: album.title,
    releaseDate: album.releaseDate,
    duration: trackMetadata.duration || 180,
    durationFormatted: trackMetadata.durationFormatted || '3:00',
    audioUrl: audioUrl || '',
    streamUrl: audioUrl || '',
    sourceUrl: trackMetadata.sourceUrl || '',
    coverImage: trackMetadata.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
    genre: trackMetadata.genre || 'Electronic',
    language: trackMetadata.language || 'Unknown',
    source: trackMetadata.source,
    sourceId: sourceTrackId,
    sourceTrackId,
    youtubeVideoId: isYouTube ? (trackMetadata.youtubeVideoId || sourceTrackId) : null,
    youtubeChannel: isYouTube ? (trackMetadata.youtubeChannel || '') : '',
    officialLabel: isYouTube ? (trackMetadata.officialLabel || '') : '',
    embeddable: isYouTube ? (trackMetadata.embeddable !== false) : true,
    license: trackMetadata.licenceName || (isYouTube ? 'YouTube IFrame Embed License' : 'Unconfirmed License / Under Review'),
    licenceName: trackMetadata.licenceName || (isYouTube ? 'YouTube IFrame Embed License' : 'Unconfirmed License / Under Review'),
    licenceUrl: trackMetadata.licenceUrl || '',
    attribution: trackMetadata.attribution || `Audio item by ${artistName}`,
    downloadPermission: Boolean(trackMetadata.downloadPermission),
    // STRICT LICENSING INVARIANTS:
    verificationStatus: isYouTube && trackMetadata.verificationStatus === 'verified' ? 'verified' : 'pending',
    playbackPermitted: isYouTube && trackMetadata.playbackPermitted === true ? true : false,
    permittedStreamingMethod: isYouTube ? 'official_youtube_embed' : 'unconfirmed',
    licensingNotes:
      trackMetadata.licensingNotes ||
      'Ingested via Stage 4.1 multi-source engine. Awaiting manual rights verification.',
    licensingReview: {
      status: 'pending',
      sourceUrl: trackMetadata.sourceUrl || '',
      licenceDeedUrl: trackMetadata.licenceUrl || '',
    },
    tags: trackMetadata.tags || [],
    isOriginal: false,
    realPlays: 0,
    demoPlays: 0,
    plays: 0,
    likesCount: 0,
  });

  // Link song to album idempotently
  await linkSongToAlbum(album._id, newSong._id);

  return {
    success: true,
    song: newSong,
  };
}

/**
 * Generic multi-provider ingestion orchestrator.
 */
export async function ingestFromProvider(
  providerName,
  {
    genre = 'electronic',
    language = 'all',
    query = '',
    limit = 10,
    offset = 0,
    batchSize = 10,
    mockTracks = null,
    skipHealthCheck = false,
    signal = null,
  } = {}
) {
  const startedAt = new Date();
  const maxLimit = Math.min(Math.max(1, parseInt(limit, 10) || 10), 100);
  const effectiveBatchSize = Math.min(Math.max(1, parseInt(batchSize, 10) || 10), 25);

  const adapter = getAdapter(providerName);

  // 1. Health Probe Check
  if (!skipHealthCheck && !mockTracks) {
    const health = await adapter.checkHealth();
    if (health.status === 'suspended') {
      const log = await SyncLog.create({
        provider: providerName,
        status: 'aborted',
        targetLanguage: language || 'all',
        targetGenre: genre || 'all',
        requestedLimit: maxLimit,
        fetchedCount: 0,
        importedCount: 0,
        duplicateCount: 0,
        failedCount: 0,
        error: health.message,
        errorCode: 'PROVIDER_SUSPENDED',
        durationMs: Date.now() - startedAt.getTime(),
        startedAt,
        completedAt: new Date(),
      });

      return {
        success: false,
        aborted: true,
        code: 'PROVIDER_SUSPENDED',
        message: health.message,
        health,
        syncLog: log,
      };
    }

    if (health.status !== 'active') {
      const log = await SyncLog.create({
        provider: providerName,
        status: 'failed',
        targetLanguage: language || 'all',
        targetGenre: genre || 'all',
        requestedLimit: maxLimit,
        fetchedCount: 0,
        importedCount: 0,
        duplicateCount: 0,
        failedCount: 0,
        error: health.message,
        errorCode: 'HEALTH_CHECK_FAILED',
        durationMs: Date.now() - startedAt.getTime(),
        startedAt,
        completedAt: new Date(),
      });

      return {
        success: false,
        code: 'HEALTH_CHECK_FAILED',
        message: health.message,
        health,
        syncLog: log,
      };
    }
  }

  // 2. Ingestion Processing Loop
  let totalFetched = 0;
  let importedCount = 0;
  let duplicateCount = 0;
  let failedCount = 0;
  const duplicateDetails = [];
  const importedTracks = [];
  let currentOffset = offset;
  let currentPage = Math.floor(offset / effectiveBatchSize) + 1;

  try {
    while (importedCount + duplicateCount < maxLimit) {
      if (signal?.aborted) {
        throw new Error('Sync operation cancelled by caller.');
      }

      const remaining = maxLimit - (importedCount + duplicateCount);
      const currentBatchLimit = Math.min(remaining, effectiveBatchSize);

      let rawItems = [];

      if (mockTracks && Array.isArray(mockTracks)) {
        rawItems = mockTracks.slice(currentOffset, currentOffset + currentBatchLimit);
        if (rawItems.length === 0) break;
      } else {
        const searchResult = await adapter.searchTracks({
          query,
          genre,
          language,
          page: currentPage,
          limit: currentBatchLimit,
          offset: currentOffset,
          signal,
        });
        rawItems = searchResult.items || [];
        if (rawItems.length === 0) break;
      }

      totalFetched += rawItems.length;

      for (const item of rawItems) {
        if (signal?.aborted) {
          throw new Error('Sync operation cancelled by caller.');
        }

        try {
          const normalized = adapter.normalizeMetadata(item, {
            requestedGenre: genre,
            requestedLanguage: language,
          });

          const ingestResult = await ingestSingleTrack(normalized);

          if (ingestResult.success) {
            importedTracks.push(ingestResult.song);
            importedCount++;
          } else if (ingestResult.duplicate) {
            duplicateCount++;
            duplicateDetails.push({
              source: normalized.source,
              sourceTrackId: normalized.sourceTrackId,
              title: normalized.title,
              artist: normalized.artist,
              reason: ingestResult.reason,
              matchedId: ingestResult.matchedId,
            });
          } else {
            failedCount++;
          }

          if (importedCount + duplicateCount >= maxLimit) {
            break;
          }
        } catch (itemErr) {
          console.error(`[Ingestion Service] Item processing error: ${itemErr.message}`);
          failedCount++;
        }
      }

      currentOffset += rawItems.length;
      currentPage++;

      // Rate limiting pacing between batch queries
      if (!mockTracks && importedCount + duplicateCount < maxLimit) {
        const delayMs = providerName === 'archive_org' ? 1000 : 600;
        await adapter.rateLimitDelay(delayMs);
      }
    }

    const completedAt = new Date();
    const durationMs = completedAt.getTime() - startedAt.getTime();
    const status =
      importedCount > 0
        ? failedCount > 0
          ? 'partial'
          : 'success'
        : duplicateCount > 0
        ? 'success'
        : 'failed';

    const log = await SyncLog.create({
      provider: providerName,
      status,
      targetLanguage: language || 'all',
      targetGenre: genre || 'all',
      requestedLimit: maxLimit,
      fetchedCount: totalFetched,
      importedCount,
      duplicateCount,
      failedCount,
      durationMs,
      startedAt,
      completedAt,
    });

    return {
      success: true,
      importedCount,
      duplicateCount,
      failedCount,
      data: {
        syncSummary: {
          provider: providerName,
          requestedLimit: maxLimit,
          fetchedCount: totalFetched,
          importedCount,
          duplicateCount,
          failedCount,
          verificationStatus: 'pending',
          language: language || 'all',
          genre,
          duplicates: duplicateDetails,
        },
        importedTracks,
        syncLog: log,
      },
      message: `Ingestion completed: ${importedCount} tracks imported (pending verification), ${duplicateCount} duplicates skipped, ${failedCount} rejected.`,
    };
  } catch (error) {
    const log = await SyncLog.create({
      provider: providerName,
      status: error.message.includes('cancelled') ? 'aborted' : 'failed',
      targetLanguage: language || 'all',
      targetGenre: genre || 'all',
      requestedLimit: maxLimit,
      fetchedCount: totalFetched,
      importedCount,
      duplicateCount,
      failedCount,
      error: error.message,
      durationMs: Date.now() - startedAt.getTime(),
      startedAt,
      completedAt: new Date(),
    });

    return {
      success: false,
      code: error.message.includes('cancelled') ? 'SYNC_CANCELLED' : 'SYNC_EXECUTION_ERROR',
      message: error.message,
      syncLog: log,
    };
  }
}
