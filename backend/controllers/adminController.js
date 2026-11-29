import axios from 'axios';
import { verifyYouTubeVideo } from '../services/youtubeVerificationService.js';
import { LicensingPolicy } from "../models/LicensingPolicy.js";
import { LicensingAuditLog } from "../models/LicensingAuditLog.js";
import { evaluateCatalogueTracks, evaluateLicensingDecision, collectTrackEvidence } from "../services/licensingEngine.js";
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
import mongoose from "mongoose";
import { SyncLog } from "../models/SyncLog.js";
import { checkJamendoHealth, checkArchiveOrgHealth, checkProviderHealth, syncJamendoCatalog, syncArchiveOrgCatalog, ingestFromProvider, getSupportedProviders } from "../services/catalogSyncService.js";
import { Song } from '../models/Song.js';
import { Artist } from '../models/Artist.js';
import { Album } from '../models/Album.js';
import { Playlist } from '../models/Playlist.js';
import { User } from '../models/User.js';
import { uploadMediaFile, deleteMediaFile } from '../services/r2StorageService.js';
import { seedDatabase } from '../services/seedService.js';
import { formatDuration, apiSuccess, apiError } from '../utils/formatters.js';
import { resolveArtistAndAlbum } from '../services/ingestionService.js';
import { normalizeLanguage } from '../utils/language.js';
import { sanitizeSongForAudience, getActivePlaybackMode, setActivePlaybackMode } from '../services/playbackAuthService.js';
import { invalidateDiscoveryCache } from './songController.js';
import {
  startBulkIngestion,
  pauseBulkIngestion,
  resumeBulkIngestion,
  stopBulkIngestion,
  getBulkIngestionStatus,
} from '../services/bulkIngestionEngine.js';

// @desc    Get system catalogue statistics
// @route   GET /api/admin/stats
// @access  Admin
export const getStats = async (req, res, next) => {
  try {
    const [totalSongs, totalArtists, totalAlbums, totalPlaylists, totalUsers, playsAggregate] =
      await Promise.all([
        Song.countDocuments(),
        Artist.countDocuments(),
        Album.countDocuments(),
        Playlist.countDocuments(),
        User.countDocuments(),
        Song.aggregate([
          {
            $group: {
              _id: null,
              totalPlays: { $sum: "$plays" },
              realPlays: { $sum: { $ifNull: ["$realPlays", 0] } },
              demoPlays: { $sum: { $ifNull: ["$demoPlays", 0] } },
            },
          },
        ]),
      ]);

    const totalPlays = playsAggregate[0]?.totalPlays || 0;
    const realPlays = playsAggregate[0]?.realPlays || 0;
    const demoPlays = playsAggregate[0]?.demoPlays || 0;

    return apiSuccess(res, {
      stats: {
        totalSongs,
        totalArtists,
        totalAlbums,
        totalPlaylists,
        totalUsers,
        totalPlays,
        realPlays,
        demoPlays,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload authorized music track & artwork (Multipart)
// @route   POST /api/admin/tracks/upload
// @access  Admin
export const uploadTrack = async (req, res, next) => {
  try {
    const { title, artist, albumTitle, genre, duration, license, lyrics, isOriginal, language, rightsConfirmed } = req.body;

    if (!title || !artist) {
      return apiError(res, "Song title and artist are required", 400, "MISSING_FIELDS");
    }

    // Require affirmative admin rights confirmation
    const isRightsConfirmed = rightsConfirmed === true || rightsConfirmed === "true" || rightsConfirmed === 1 || rightsConfirmed === "1";
    if (!isRightsConfirmed) {
      return apiError(
        res,
        "Admin confirmation that music is owned by uploader or authorized for public distribution is required.",
        400,
        "RIGHTS_CONFIRMATION_REQUIRED"
      );
    }

    // Duplicate track check
    const trimmedTitle = title.trim();
    const trimmedArtist = artist.trim();
    const existingDuplicate = await Song.findOne({
      title: new RegExp("^" + escapeRegex(trimmedTitle) + "$", "i"),
      artist: new RegExp("^" + escapeRegex(trimmedArtist) + "$", "i")
    });
    if (existingDuplicate) {
      return apiError(res, "A track titled \"" + trimmedTitle + "\" by \"" + trimmedArtist + "\" already exists in the catalogue.", 409, "DUPLICATE_TRACK");
    }

    if (!req.files || !req.files.audio || req.files.audio.length === 0) {
      return apiError(res, "Audio file is required", 400, "AUDIO_FILE_REQUIRED");
    }

    const audioFile = req.files.audio[0];
    const coverFile = req.files.coverImage ? req.files.coverImage[0] : null;

    // Upload audio to Cloudflare R2 (or local fallback)
    const audioUrl = await uploadMediaFile(audioFile, "audio");

    // Upload cover image or use default
    let coverImage = "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80";
    if (coverFile) {
      coverImage = await uploadMediaFile(coverFile, "covers");
    }

    const durationSec = parseInt(duration, 10) || 180;
    const finalAlbumTitle = albumTitle && albumTitle.trim() ? albumTitle.trim() : "Single";
    const finalGenre = genre && genre.trim() ? genre.trim() : "Pop";
    const finalLang = language ? normalizeLanguage(language.trim()) : "English";

    // Link/Upsert Artist and Album documents in MongoDB
    let artistId = null;
    let albumId = null;
    try {
      const { artist: resolvedArtist, album: resolvedAlbum } = await resolveArtistAndAlbum({
        artist: trimmedArtist,
        albumTitle: finalAlbumTitle,
        coverImage,
        genre: finalGenre,
        releaseDate: new Date()
      });
      if (resolvedArtist) artistId = resolvedArtist._id;
      if (resolvedAlbum) albumId = resolvedAlbum._id;
    } catch (relErr) {
      console.warn(`[uploadTrack] Relation resolution notice: ${relErr.message}`);
    }

    const newSong = await Song.create({
      title: trimmedTitle,
      artist: trimmedArtist,
      artistId,
      album: albumId,
      albumTitle: finalAlbumTitle,
      genre: finalGenre,
      language: finalLang,
      duration: durationSec,
      durationFormatted: formatDuration(durationSec),
      audioUrl,
      streamUrl: audioUrl,
      sourceUrl: audioUrl,
      coverImage,
      license: license && license.trim() ? license.trim() : "Admin Direct Upload / Rights Confirmed",
      licenceName: license && license.trim() ? license.trim() : "Admin Direct Upload / Rights Confirmed",
      licenceUrl: "",
      lyrics: lyrics || "",
      isOriginal: isOriginal === "true" || isOriginal === true,
      source: "admin_upload",
      isDirectAdminUpload: true,
      rightsConfirmed: true,
      rightsConfirmedAt: new Date(),
      rightsConfirmedBy: req.user?._id || null,
      uploadedBy: req.user?._id || null,
      plays: 0,
      realPlays: 0,
      demoPlays: 0,
      verificationStatus: "verified",
      playbackPermitted: true,
      permittedStreamingMethod: "direct_cdn_stream",
      licensingReview: {
        status: "approved",
        reviewedBy: req.user?._id || null,
        reviewedAt: new Date(),
        reviewerNotes: "Manual admin upload. Rights ownership confirmed by administrator."
      }
    });

    invalidateDiscoveryCache();
    return apiSuccess(res, { song: sanitizeSongForAudience(newSong, req.user) }, "Track uploaded and registered in catalogue", 201);
  } catch (error) {
    next(error);
  }
};

// @desc    Batch upload authorized music tracks & artwork
// @route   POST /api/admin/tracks/upload-batch
// @access  Admin
export const uploadBatchTracks = async (req, res, next) => {
  try {
    const { genre, language, rightsConfirmed, defaultAlbumTitle, defaultArtist } = req.body;

    const isRightsConfirmed = rightsConfirmed === true || rightsConfirmed === "true" || rightsConfirmed === 1 || rightsConfirmed === "1";
    if (!isRightsConfirmed) {
      return apiError(
        res,
        "Admin confirmation that music is owned by uploader or authorized for public distribution is required.",
        400,
        "RIGHTS_CONFIRMATION_REQUIRED"
      );
    }

    const audioFiles = req.files?.audioFiles || (req.files?.audio ? req.files.audio : []);
    if (!audioFiles || audioFiles.length === 0) {
      return apiError(res, "At least one audio file is required for batch upload.", 400, "AUDIO_FILES_REQUIRED");
    }

    const coverFile = req.files?.coverImage ? req.files.coverImage[0] : null;
    let defaultCover = "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80";
    if (coverFile) {
      defaultCover = await uploadMediaFile(coverFile, "covers");
    }

    const uploadedSongs = [];
    const errors = [];
    const finalGenre = genre && genre.trim() ? genre.trim() : "Pop";
    const finalLang = language ? normalizeLanguage(language.trim()) : "English";
    const albumTitle = defaultAlbumTitle && defaultAlbumTitle.trim() ? defaultAlbumTitle.trim() : "Single";

    for (const file of audioFiles) {
      try {
        const rawName = file.originalname.replace(/\.[^/.]+$/, "").trim();
        let derivedArtist = defaultArtist && defaultArtist.trim() ? defaultArtist.trim() : "Admin Artist";
        let derivedTitle = rawName;

        if (rawName.includes(" - ")) {
          const parts = rawName.split(" - ");
          derivedArtist = parts[0].trim();
          derivedTitle = parts.slice(1).join(" - ").trim();
        }

        const audioUrl = await uploadMediaFile(file, "audio");

        let artistId = null;
        let albumId = null;
        try {
          const { artist: resolvedArtist, album: resolvedAlbum } = await resolveArtistAndAlbum({
            artist: derivedArtist,
            albumTitle,
            coverImage: defaultCover,
            genre: finalGenre,
            releaseDate: new Date()
          });
          if (resolvedArtist) artistId = resolvedArtist._id;
          if (resolvedAlbum) albumId = resolvedAlbum._id;
        } catch (relErr) {
          console.warn(`[uploadBatchTracks] Relation notice: ${relErr.message}`);
        }

        const song = await Song.create({
          title: derivedTitle,
          artist: derivedArtist,
          artistId,
          album: albumId,
          albumTitle,
          genre: finalGenre,
          language: finalLang,
          duration: 180,
          durationFormatted: "3:00",
          audioUrl,
          streamUrl: audioUrl,
          sourceUrl: audioUrl,
          coverImage: defaultCover,
          license: "Admin Direct Upload / Rights Confirmed",
          licenceName: "Admin Direct Upload / Rights Confirmed",
          licenceUrl: "",
          source: "admin_upload",
          isDirectAdminUpload: true,
          rightsConfirmed: true,
          rightsConfirmedAt: new Date(),
          rightsConfirmedBy: req.user?._id || null,
          uploadedBy: req.user?._id || null,
          plays: 0,
          realPlays: 0,
          demoPlays: 0,
          verificationStatus: "verified",
          playbackPermitted: true,
          permittedStreamingMethod: "direct_cdn_stream",
          licensingReview: {
            status: "approved",
            reviewedBy: req.user?._id || null,
            reviewedAt: new Date(),
            reviewerNotes: "Manual batch upload. Rights confirmed by administrator."
          }
        });

        uploadedSongs.push(sanitizeSongForAudience(song, req.user));
      } catch (fileErr) {
        errors.push({ filename: file.originalname, error: fileErr.message });
      }
    }

    invalidateDiscoveryCache();
    return apiSuccess(
      res,
      { songs: uploadedSongs, results: uploadedSongs, count: uploadedSongs.length, uploadedCount: uploadedSongs.length, errors },
      `${uploadedSongs.length} tracks uploaded and published successfully.`,
      201
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Update track metadata
// @route   PUT /api/admin/tracks/:id
// @access  Admin
export const updateTrack = async (req, res, next) => {
  try {
    const song = await Song.findById(req.params.id);
    if (!song) {
      return apiError(res, 'Track not found', 404, 'TRACK_NOT_FOUND');
    }

    const { title, artist, albumTitle, genre, license, lyrics, isOriginal, language, coverImage } = req.body;
    if (title) song.title = title.trim();
    if (artist) song.artist = artist.trim();
    if (albumTitle) song.albumTitle = albumTitle.trim();
    if (genre) song.genre = genre.trim();
    if (language) song.language = normalizeLanguage(language.trim());
    if (license) {
      song.license = license;
      song.licenceName = license;
    }
    if (lyrics !== undefined) song.lyrics = lyrics;
    if (isOriginal !== undefined) song.isOriginal = isOriginal === 'true' || isOriginal === true;

    // Artwork update support: via uploaded file or string URL
    if (req.files?.coverImage && req.files.coverImage.length > 0) {
      song.coverImage = await uploadMediaFile(req.files.coverImage[0], "covers");
    } else if (coverImage && typeof coverImage === 'string' && coverImage.trim()) {
      song.coverImage = coverImage.trim();
    }

    // Keep Artist/Album relations synchronized if artist or albumTitle updated
    if (artist || albumTitle) {
      try {
        const { artist: resolvedArtist, album: resolvedAlbum } = await resolveArtistAndAlbum({
          artist: song.artist,
          albumTitle: song.albumTitle,
          coverImage: song.coverImage,
          genre: song.genre
        });
        if (resolvedArtist) song.artistId = resolvedArtist._id;
        if (resolvedAlbum) song.album = resolvedAlbum._id;
      } catch (relErr) {
        console.warn(`[updateTrack] Relation sync warning: ${relErr.message}`);
      }
    }

    const updated = await song.save();
    invalidateDiscoveryCache();
    return apiSuccess(res, { song: sanitizeSongForAudience(updated, req.user) }, 'Track updated successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    Delete track from catalogue and storage
// @route   DELETE /api/admin/tracks/:id
// @access  Admin
export const deleteTrack = async (req, res, next) => {
  try {
    const song = await Song.findById(req.params.id);
    if (!song) {
      return apiError(res, 'Track not found', 404, 'TRACK_NOT_FOUND');
    }

    // Delete media file from Cloudflare R2 or local storage
    if (song.audioUrl) {
      await deleteMediaFile(song.audioUrl);
    }
    if (song.coverImage && (song.coverImage.includes('/uploads/') || song.coverImage.includes('r2.cloudflarestorage.com'))) {
      await deleteMediaFile(song.coverImage);
    }

    await Song.findByIdAndDelete(req.params.id);

    invalidateDiscoveryCache();
    return apiSuccess(res, { id: req.params.id }, 'Track deleted successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    List all registered users
// @route   GET /api/admin/users
// @access  Admin
export const getUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const skip = (page - 1) * limit;

    const total = await User.countDocuments();
    const users = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return apiSuccess(res, {
      users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user role
// @route   PUT /api/admin/users/:id/role
// @access  Admin
export const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin', 'artist'].includes(role)) {
      return apiError(res, 'Invalid role. Must be user, admin, or artist', 400, 'INVALID_ROLE');
    }

    if (req.user && req.user._id.toString() === req.params.id && role !== 'admin') {
      return apiError(res, "Administrators cannot demote their own account to prevent system lockout.", 400, "SELF_DEMOTION_NOT_ALLOWED");
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    ).select('-password');

    if (!user) {
      return apiError(res, 'User not found', 404, 'USER_NOT_FOUND');
    }

    return apiSuccess(res, { user }, 'User role updated successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    Trigger database re-seed
// @route   POST /api/admin/seed
// @access  Admin
export const triggerSeed = async (req, res, next) => {
  try {
    await seedDatabase();
    return apiSuccess(res, {}, 'Database seeded successfully');
  } catch (error) {
    next(error);
  }
};


// @desc    Get Jamendo API health & catalogue sync stats
// @route   GET /api/admin/sync/status
// @access  Admin
export const getSyncStatus = async (req, res, next) => {
  try {
    const provider = String(req.query.provider || "jamendo").toLowerCase().trim();
    const health = await checkProviderHealth(provider);
    const sourceFilter = provider === 'youtube' ? { $in: ['youtube', 'youtube_official'] } : provider;
    const logFilter = provider === 'youtube' ? { $in: ['youtube', 'youtube_official'] } : provider;
    const [totalImported, pendingVerification, verifiedImported, lastSync] = await Promise.all([
      Song.countDocuments({ source: sourceFilter }),
      Song.countDocuments({ source: sourceFilter, verificationStatus: "pending" }),
      Song.countDocuments({ source: sourceFilter, verificationStatus: "verified" }),
      SyncLog.findOne({ provider: logFilter }).sort({ createdAt: -1 }),
    ]);

    return apiSuccess(res, {
      provider,
      health,
      stats: {
        totalImportedTracks: totalImported,
        pendingVerification,
        verifiedTracks: verifiedImported,
      },
      lastSync,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Trigger Jamendo catalog sync
// @route   POST /api/admin/sync/start
// @access  Admin
export const startSync = async (req, res, next) => {
  try {
    const { provider, genre, language, query, limit, offset, batchSize, mockTracks } = req.body;
    const targetProvider = String(provider || "jamendo").toLowerCase().trim();
    const result = await ingestFromProvider(targetProvider, {
      genre: genre || "electronic",
      language: language || "all",
      query: query || "",
      limit: parseInt(limit, 10) || 10,
      offset: parseInt(offset, 10) || 0,
      batchSize: parseInt(batchSize, 10) || 10,
      mockTracks: mockTracks || null,
    });

    if (!result.success) {
      return res.status(result.aborted ? 409 : 400).json({
        success: false,
        error: {
          code: result.code || "SYNC_FAILED",
          message: result.message,
          health: result.health,
        },
        data: {
          syncLog: result.syncLog,
        },
      });
    }

    return apiSuccess(res, result.data, result.message, 200);
  } catch (error) {
    next(error);
  }
};

// @desc    Get sync history logs
// @route   GET /api/admin/sync/logs
// @access  Admin
export const getSyncLogs = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const skip = (page - 1) * limit;

    const { provider, status } = req.query;
    const query = {};
    if (provider && provider !== "all") query.provider = provider.toLowerCase();
    if (status && status !== "all") query.status = status.toLowerCase();

    const total = await SyncLog.countDocuments(query);
    const logs = await SyncLog.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return apiSuccess(res, {
      logs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get aggregated API Sync Manager dashboard metrics (Phase 7)
// @route   GET /api/admin/sync/dashboard
// @access  Admin
export const getSyncDashboardStats = async (req, res, next) => {
  try {
    const [
      totalSongs,
      totalArtists,
      totalAlbums,
      jamendoCount,
      audiusCount,
      archiveOrgCount,
      youtubeCount,
      adminUploadCount,
      verifiedCount,
      pendingCount,
      restrictedCount,
      playableCount,
      lastSyncLog,
      engineStatus,
    ] = await Promise.all([
      Song.countDocuments(),
      Artist.countDocuments(),
      Album.countDocuments(),
      Song.countDocuments({ source: 'jamendo' }),
      Song.countDocuments({ source: 'audius' }),
      Song.countDocuments({ source: 'archive_org' }),
      Song.countDocuments({ source: 'youtube_official' }),
      Song.countDocuments({ source: 'admin_upload' }),
      Song.countDocuments({ verificationStatus: 'verified' }),
      Song.countDocuments({ verificationStatus: 'pending' }),
      Song.countDocuments({ verificationStatus: 'restricted' }),
      Song.countDocuments({ playbackPermitted: true }),
      SyncLog.findOne().sort({ createdAt: -1 }),
      getBulkIngestionStatus(),
    ]);

    const MIN_TARGET = 1000;
    const PREFERRED_TARGET = 2000;

    return apiSuccess(res, {
      catalogue: {
        totalSongs,
        totalArtists,
        totalAlbums,
        minTarget: MIN_TARGET,
        preferredTarget: PREFERRED_TARGET,
        remainingToMinTarget: Math.max(0, MIN_TARGET - totalSongs),
        remainingToPreferredTarget: Math.max(0, PREFERRED_TARGET - totalSongs),
        totalUniqueSongsImported: totalSongs - adminUploadCount,
        totalAdminUploads: adminUploadCount,
      },
      providers: {
        jamendo: jamendoCount,
        audius: audiusCount,
        archive_org: archiveOrgCount,
        youtube: youtubeCount,
      },
      licensing: {
        verified: verifiedCount,
        pending: pendingCount,
        restricted: restrictedCount,
        playable: playableCount,
      },
      engine: engineStatus,
      lastSync: lastSyncLog,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Start large-scale bulk ingestion
// @route   POST /api/admin/sync/bulk-start
// @access  Admin
export const startBulkSync = async (req, res, next) => {
  try {
    const { targetCount = 2000, providers, batchSize = 25 } = req.body;
    const result = await startBulkIngestion({
      targetCount: parseInt(targetCount, 10) || 2000,
      providers: Array.isArray(providers) && providers.length > 0 ? providers : ['jamendo', 'audius', 'archive_org', 'youtube'],
      batchSize: parseInt(batchSize, 10) || 25,
    });
    return apiSuccess(res, result, result.message);
  } catch (error) {
    next(error);
  }
};

// @desc    Pause active bulk ingestion
// @route   POST /api/admin/sync/pause
// @access  Admin
export const pauseBulkSync = async (req, res, next) => {
  try {
    const result = pauseBulkIngestion();
    return apiSuccess(res, result, result.message);
  } catch (error) {
    next(error);
  }
};

// @desc    Resume paused bulk ingestion
// @route   POST /api/admin/sync/resume
// @access  Admin
export const resumeBulkSync = async (req, res, next) => {
  try {
    const result = resumeBulkIngestion();
    return apiSuccess(res, result, result.message);
  } catch (error) {
    next(error);
  }
};

// @desc    Stop active bulk ingestion
// @route   POST /api/admin/sync/stop
// @access  Admin
export const stopBulkSync = async (req, res, next) => {
  try {
    const result = stopBulkIngestion();
    return apiSuccess(res, result, result.message);
  } catch (error) {
    next(error);
  }
};

// @desc    Retry failed sync jobs
// @route   POST /api/admin/sync/retry-failed
// @access  Admin
export const retryFailedSync = async (req, res, next) => {
  try {
    const failedLogs = await SyncLog.find({ status: 'failed' }).sort({ createdAt: -1 }).limit(5);
    const retryProviders = [...new Set(failedLogs.map((l) => l.provider).filter((p) => p && p !== 'bulk_ingest'))];

    if (retryProviders.length === 0) {
      retryProviders.push('jamendo', 'audius', 'archive_org');
    }

    const result = await startBulkIngestion({
      targetCount: 2000,
      providers: retryProviders,
      batchSize: 20,
    });

    return apiSuccess(res, result, `Retrying sync for providers: ${retryProviders.join(', ')}`);
  } catch (error) {
    next(error);
  }
};

export const getLicensingTracks = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;

    const { status, verificationStatus, provider, source, language, genre, search, aiDecision, commercialSafe } = req.query;
    const query = {};

    if (status && status !== "all") {
      query["licensingReview.status"] = status.toLowerCase();
    }

    if (verificationStatus && verificationStatus !== "all") {
      query.verificationStatus = verificationStatus.toLowerCase();
    }
    if (aiDecision && aiDecision !== "all") {
      query["aiLicensing.decision"] = aiDecision.toLowerCase();
    }
    if (commercialSafe === "true") {
      query["aiLicensing.commercialTransition.commercialSafe"] = true;
    } else if (commercialSafe === "false") {
      query["aiLicensing.commercialTransition.nonCommercialOnly"] = true;
    }

    const targetSource = provider || source;
    if (targetSource && targetSource !== "all") {
      query.source = targetSource.toLowerCase();
    }

    if (language && language !== "all") {
      query.language = new RegExp("^" + language.trim() + "$", "i");
    }

    if (genre && genre !== "all") {
      query.genre = new RegExp("^" + genre.trim() + "$", "i");
    }

    if (search && search.trim()) {
      const term = escapeRegex(search.trim());
      query.$or = [
        { title: new RegExp(term, "i") },
        { artist: new RegExp(term, "i") },
        { license: new RegExp(term, "i") },
      ];
    }

    const total = await Song.countDocuments(query);
    const songs = await Song.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return apiSuccess(res, {
      songs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getLicensingSummary = async (req, res, next) => {
  try {
    const [
      totalTracks,
      verifiedCount,
      pendingCount,
      restrictedCount,
      approvedReviews,
      pendingReviews,
      rejectedReviews,
    ] = await Promise.all([
      Song.countDocuments({}),
      Song.countDocuments({ verificationStatus: "verified" }),
      Song.countDocuments({ verificationStatus: "pending" }),
      Song.countDocuments({ verificationStatus: "restricted" }),
      Song.countDocuments({ "licensingReview.status": "approved" }),
      Song.countDocuments({ "licensingReview.status": "pending" }),
      Song.countDocuments({ "licensingReview.status": "rejected" }),
    ]);

    return apiSuccess(res, {
      summary: {
        totalTracks,
        verifiedCount,
        pendingCount,
        restrictedCount,
        reviews: {
          approved: approvedReviews,
          pending: pendingReviews,
          rejected: rejectedReviews,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit licensing review decision for a track
// @route   POST /api/admin/licensing/review/:id
// @access  Admin
export const reviewTrackLicensing = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, reviewerNotes, evidenceUrl, licenceDeedUrl, sourceUrl } = req.body;

    let song = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      song = await Song.findById(id);
    }
    if (!song) {
      song = await Song.findOne({
        $or: [{ sourceTrackId: id }, { sourceId: id }],
      });
    }

    if (!song) {
      return apiError(res, "Track not found", 404, "TRACK_NOT_FOUND");
    }

    if (!["approved", "rejected", "pending"].includes(status)) {
      return apiError(
        res,
        "Invalid status. Allowed values: approved, rejected, pending",
        400,
        "INVALID_STATUS"
      );
    }

    if (!reviewerNotes || typeof reviewerNotes !== "string" || reviewerNotes.trim().length < 5) {
      return apiError(
        res,
        "Reviewer notes are required (minimum 5 characters explaining the decision).",
        400,
        "NOTES_REQUIRED"
      );
    }

    // Require actual licence deed URLs and track-specific source URLs as evidence for approval
    if (status === "approved") {
      const isHttpUrl = (url) => typeof url === "string" && /^https?:\/\/.+/i.test(url.trim());

      const effectiveDeedUrl = (licenceDeedUrl || song.licenceUrl || "").trim();
      const effectiveSourceUrl = (sourceUrl || song.sourceUrl || "").trim();
      const effectiveEvidenceUrl = (evidenceUrl || "").trim();

      if (!isHttpUrl(effectiveDeedUrl)) {
        return apiError(
          res,
          "A valid HTTP/HTTPS Licence Deed URL is strictly required as legal evidence for approval.",
          400,
          "DEED_URL_REQUIRED"
        );
      }

      if (!isHttpUrl(effectiveSourceUrl)) {
        return apiError(
          res,
          "A valid HTTP/HTTPS track-specific Source URL is strictly required as evidence for approval.",
          400,
          "SOURCE_URL_REQUIRED"
        );
      }

      if (!isHttpUrl(effectiveEvidenceUrl)) {
        return apiError(
          res,
          "A valid HTTP/HTTPS Evidence URL (API verification endpoint or registration deed) is required for approval.",
          400,
          "EVIDENCE_URL_REQUIRED"
        );
      }

      // Check against procedural/unauthorized test files
      if (
        song.source === "original" &&
        (!song.attribution || song.attribution.includes("Procedural"))
      ) {
        return apiError(
          res,
          "Procedural/sample audio without genuine artist release agreements cannot be approved.",
          403,
          "UNAUTHORIZED_AUDIO_SOURCE"
        );
      }

      song.verificationStatus = "verified";
      song.playbackPermitted = true;
      song.permittedStreamingMethod = "direct_cdn_stream";
      song.licenceUrl = effectiveDeedUrl;
      song.sourceUrl = effectiveSourceUrl;
      song.licensingReview = {
        status: "approved",
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
        reviewerNotes: reviewerNotes.trim(),
        evidenceUrl: effectiveEvidenceUrl,
        licenceDeedUrl: effectiveDeedUrl,
        sourceUrl: effectiveSourceUrl,
      };
    } else if (status === "rejected") {
      song.verificationStatus = "restricted";
      song.playbackPermitted = false;
      song.permittedStreamingMethod = "none";
      song.licensingReview = {
        status: "rejected",
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
        reviewerNotes: reviewerNotes.trim(),
        evidenceUrl: (evidenceUrl || "").trim(),
        licenceDeedUrl: (licenceDeedUrl || song.licenceUrl || "").trim(),
        sourceUrl: (sourceUrl || song.sourceUrl || "").trim(),
      };
    } else {
      // status === "pending"
      song.verificationStatus = "pending";
      song.playbackPermitted = false;
      song.licensingReview = {
        status: "pending",
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
        reviewerNotes: reviewerNotes.trim(),
        evidenceUrl: (evidenceUrl || "").trim(),
        licenceDeedUrl: (licenceDeedUrl || song.licenceUrl || "").trim(),
        sourceUrl: (sourceUrl || song.sourceUrl || "").trim(),
      };
    }

    await song.save();

    return apiSuccess(
      res,
      { song },
      `Licensing review recorded successfully with decision: ${status}`
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Get Licensing Policy & Engine Status
// @route   GET /api/admin/licensing/policy
// @access  Admin
export const getLicensingPolicy = async (req, res, next) => {
  try {
    const policy = await LicensingPolicy.getOrCreatePolicy();
    const [
      autoApprovedCount,
      pendingReviewCount,
      restrictedCount,
      nonCommercialOnlyCount,
      commercialSafeCount,
    ] = await Promise.all([
      Song.countDocuments({ "aiLicensing.decision": "auto_approved" }),
      Song.countDocuments({ "aiLicensing.decision": "pending_manual_review" }),
      Song.countDocuments({ "aiLicensing.decision": "restricted" }),
      Song.countDocuments({ "aiLicensing.commercialTransition.nonCommercialOnly": true }),
      Song.countDocuments({ "aiLicensing.commercialTransition.commercialSafe": true }),
    ]);

    return apiSuccess(res, {
      policy,
      stats: {
        autoApprovedCount,
        pendingReviewCount,
        restrictedCount,
        nonCommercialOnlyCount,
        commercialSafeCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Licensing Policy (e.g. Kill Switch, Auto-Approval)
// @route   PUT /api/admin/licensing/policy
// @access  Admin
export const updateLicensingPolicy = async (req, res, next) => {
  try {
    const policy = await LicensingPolicy.getOrCreatePolicy();
    const { killSwitchEnabled, autoApprovalEnabled, minConfidenceThreshold } = req.body;

    const previousKillSwitch = policy.killSwitchEnabled;

    if (typeof killSwitchEnabled === "boolean") {
      policy.killSwitchEnabled = killSwitchEnabled;
    }
    if (typeof autoApprovalEnabled === "boolean") {
      policy.autoApprovalEnabled = autoApprovalEnabled;
    }
    if (typeof minConfidenceThreshold === "number" && minConfidenceThreshold >= 0.5 && minConfidenceThreshold <= 1.0) {
      policy.minConfidenceThreshold = minConfidenceThreshold;
    }

    policy.updatedBy = req.user._id;
    await policy.save();

    if (previousKillSwitch !== policy.killSwitchEnabled) {
      await LicensingAuditLog.create({
        action: "kill_switch_toggled",
        explanation: `Emergency Kill Switch toggled to ${policy.killSwitchEnabled ? "ENABLED (Approvals Halted)" : "DISABLED (Normal Operations)"}`,
        actor: req.user.email || req.user.name || "admin",
        userId: req.user._id,
      });
    }

    return apiSuccess(res, { policy }, "Licensing policy updated successfully");
  } catch (error) {
    next(error);
  }
};

// @desc    Trigger AI Licensing Evaluation across tracks
// @route   POST /api/admin/licensing/evaluate
// @access  Admin
export const runAILicensingEvaluation = async (req, res, next) => {
  try {
    const { dryRun = true } = req.body;
    const policy = await LicensingPolicy.getOrCreatePolicy();

    // If dryRun is false, auto-approval must be enabled on policy and kill switch disabled
    const effectiveDryRun = Boolean(dryRun) || !policy.autoApprovalEnabled || policy.killSwitchEnabled;

    const results = await evaluateCatalogueTracks({
      dryRun: effectiveDryRun,
      filterQuery: { verificationStatus: "pending" },
    });

    return apiSuccess(
      res,
      {
        dryRun: effectiveDryRun,
        summary: results,
      },
      effectiveDryRun
        ? "AI licensing evaluation completed in READ-ONLY audit mode. Zero production statuses mutated."
        : "AI licensing evaluation and auto-approval completed successfully."
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Get Licensing Audit Logs
// @route   GET /api/admin/licensing/audit-logs
// @access  Admin
export const getLicensingAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;
    const { action } = req.query;

    const query = {};
    if (action && action !== "all") {
      query.action = action;
    }

    const total = await LicensingAuditLog.countDocuments(query);
    const logs = await LicensingAuditLog.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return apiSuccess(res, {
      logs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Evaluate or trigger Commercial Transition Revocation
// @route   POST /api/admin/licensing/commercial-transition
// @access  Admin
export const triggerCommercialTransition = async (req, res, next) => {
  try {
    const { execute = false } = req.body;

    const nonCommercialTracks = await Song.find({
      "aiLicensing.commercialTransition.nonCommercialOnly": true,
    }).select("title artist licenceName source verificationStatus playbackPermitted");

    if (!execute) {
      return apiSuccess(res, {
        simulated: true,
        affectedCount: nonCommercialTracks.length,
        tracks: nonCommercialTracks,
        message: "Simulation: These tracks would be automatically flagged and disabled upon commercial transition.",
      });
    }

    // Execute revocation
    const updated = await Song.updateMany(
      { "aiLicensing.commercialTransition.nonCommercialOnly": true },
      {
        $set: {
          playbackPermitted: false,
          "aiLicensing.commercialTransition.flaggedForCommercialRevocation": true,
        },
      }
    );

    const policy = await LicensingPolicy.getOrCreatePolicy();
    policy.commercialTransitionTriggered = true;
    policy.commercialTransitionAt = new Date();
    policy.operatingModel = "commercial";
    await policy.save();

    await LicensingAuditLog.create({
      action: "commercial_revocation",
      explanation: `Commercial transition triggered: ${updated.modifiedCount} non-commercial tracks automatically revoked from public playback.`,
      actor: req.user.email || req.user.name || "admin",
      userId: req.user._id,
    });

    return apiSuccess(res, {
      executed: true,
      revokedCount: updated.modifiedCount,
    }, "Commercial transition executed: Non-commercial tracks revoked from playback.");
  } catch (error) {
    next(error);
  }
};

// @desc    Get Playback Mode status and catalogue statistics (Mode 1 vs Mode 2)
// @route   GET /api/admin/playback-mode
// @access  Admin
export const getPlaybackModeStatus = async (req, res, next) => {
  try {
    const policy = await LicensingPolicy.getOrCreatePolicy();
    const activeMode = policy.playbackMode || getActivePlaybackMode() || "admin_control";

    const [
      totalSongs,
      restrictedCount,
      pendingCount,
      verifiedCount,
      adminDisabledCount,
      playableStreamCount,
      pendingPlayableInMode1,
      unavailableSourcesCount
    ] = await Promise.all([
      Song.countDocuments(),
      Song.countDocuments({ verificationStatus: 'restricted' }),
      Song.countDocuments({ verificationStatus: { $in: ['pending', 'unverified'] } }),
      Song.countDocuments({ verificationStatus: 'verified' }),
      Song.countDocuments({ adminPlaybackEnabled: false }),
      Song.countDocuments({
        verificationStatus: { $ne: 'restricted' },
        adminPlaybackEnabled: { $ne: false },
        $or: [
          { audioUrl: { $exists: true, $ne: '' } },
          { streamUrl: { $exists: true, $ne: '' } },
          { youtubeVideoId: { $exists: true, $nin: [null, ''] } }
        ]
      }),
      Song.countDocuments({
        verificationStatus: { $in: ['pending', 'unverified'] },
        adminPlaybackEnabled: { $ne: false },
        $or: [
          { audioUrl: { $exists: true, $ne: '' } },
          { streamUrl: { $exists: true, $ne: '' } },
          { youtubeVideoId: { $exists: true, $nin: [null, ''] } }
        ]
      }),
      Song.countDocuments({
        audioUrl: { $in: [null, ''] },
        streamUrl: { $in: [null, ''] },
        youtubeVideoId: { $in: [null, ''] }
      })
    ]);

    const mode1Playable = playableStreamCount;
    const mode1Blocked = Math.max(0, totalSongs - mode1Playable);
    const mode2Playable = verifiedCount;
    const currentPlayable = activeMode === 'admin_control' ? mode1Playable : mode2Playable;

    return apiSuccess(res, {
      activeMode,
      modeTitle: activeMode === 'admin_control' ? 'Mode 1 – Full Admin Control' : 'Mode 2 – Automatic Licensing',
      modeDescription: activeMode === 'admin_control'
        ? 'All catalogue songs are playable by default under direct administrator control. Internal licensing status, review gates, and PDF document uploads are optional.'
        : 'Songs are evaluated against automated licensing verification and provenance criteria. Pending, unverified, or unconfirmed songs remain blocked until verified.',
      stats: {
        totalSongs,
        playableSongs: currentPlayable,
        pendingSongs: pendingCount,
        restrictedSongs: restrictedCount,
        adminDisabledSongs: adminDisabledCount,
        mode1PlayableCount: mode1Playable,
        mode1BlockedCount: mode1Blocked,
        pendingPlayableInMode1,
        unavailableSourcesCount,
        mode2PlayableCount: mode2Playable,
      },
      policy: {
        operatingModel: policy.operatingModel,
        killSwitchEnabled: policy.killSwitchEnabled,
        autoApprovalEnabled: policy.autoApprovalEnabled,
      }
    }, 'Playback mode retrieved successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    Switch playback mode (Mode 1 - Full Admin Control vs Mode 2 - Automatic Licensing)
// @route   PUT /api/admin/playback-mode
// @access  Admin
export const updatePlaybackMode = async (req, res, next) => {
  try {
    const { mode } = req.body;
    if (!['admin_control', 'auto_licensing'].includes(mode)) {
      return apiError(res, 'Invalid playback mode. Must be "admin_control" or "auto_licensing".', 400, 'INVALID_MODE');
    }

    const updatedPolicy = await setActivePlaybackMode(mode, req.user);
    invalidateDiscoveryCache();

    await LicensingAuditLog.create({
      action: "playback_mode_switched",
      explanation: `Administrator switched playback mode to: ${mode === 'admin_control' ? 'Mode 1 – Full Admin Control' : 'Mode 2 – Automatic Licensing'}.`,
      actor: req.user.email || req.user.username || "admin",
      userId: req.user._id,
    });

    const [
      totalSongs,
      restrictedCount,
      pendingCount,
      verifiedCount,
      adminDisabledCount,
      playableStreamCount,
      pendingPlayableInMode1,
      unavailableSourcesCount
    ] = await Promise.all([
      Song.countDocuments(),
      Song.countDocuments({ verificationStatus: 'restricted' }),
      Song.countDocuments({ verificationStatus: { $in: ['pending', 'unverified'] } }),
      Song.countDocuments({ verificationStatus: 'verified' }),
      Song.countDocuments({ adminPlaybackEnabled: false }),
      Song.countDocuments({
        verificationStatus: { $ne: 'restricted' },
        adminPlaybackEnabled: { $ne: false },
        $or: [
          { audioUrl: { $exists: true, $ne: '' } },
          { streamUrl: { $exists: true, $ne: '' } },
          { youtubeVideoId: { $exists: true, $nin: [null, ''] } }
        ]
      }),
      Song.countDocuments({
        verificationStatus: { $in: ['pending', 'unverified'] },
        adminPlaybackEnabled: { $ne: false },
        $or: [
          { audioUrl: { $exists: true, $ne: '' } },
          { streamUrl: { $exists: true, $ne: '' } },
          { youtubeVideoId: { $exists: true, $nin: [null, ''] } }
        ]
      }),
      Song.countDocuments({
        audioUrl: { $in: [null, ''] },
        streamUrl: { $in: [null, ''] },
        youtubeVideoId: { $in: [null, ''] }
      })
    ]);

    const mode1Playable = playableStreamCount;
    const mode1Blocked = Math.max(0, totalSongs - mode1Playable);
    const mode2Playable = verifiedCount;
    const currentPlayable = mode === 'admin_control' ? mode1Playable : mode2Playable;

    return apiSuccess(res, {
      activeMode: mode,
      modeTitle: mode === 'admin_control' ? 'Mode 1 – Full Admin Control' : 'Mode 2 – Automatic Licensing',
      modeDescription: mode === 'admin_control'
        ? 'All catalogue songs are playable by default under direct administrator control. Internal licensing status, review gates, and PDF document uploads are optional.'
        : 'Songs are evaluated against automated licensing verification and provenance criteria. Pending, unverified, or unconfirmed songs remain blocked until verified.',
      stats: {
        totalSongs,
        playableSongs: currentPlayable,
        pendingSongs: pendingCount,
        restrictedSongs: restrictedCount,
        adminDisabledSongs: adminDisabledCount,
        mode1PlayableCount: mode1Playable,
        mode1BlockedCount: mode1Blocked,
        pendingPlayableInMode1,
        unavailableSourcesCount,
        mode2PlayableCount: mode2Playable,
      },
      policy: updatedPolicy
    }, `Playback mode switched to ${mode === 'admin_control' ? 'Mode 1 (Full Admin Control)' : 'Mode 2 (Automatic Licensing)'} successfully`);
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle individual song playback availability
// @route   PUT /api/admin/songs/:id/playback-toggle
// @access  Admin
export const toggleSongPlayback = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { enabled } = req.body;

    const song = await Song.findById(id);
    if (!song) {
      return apiError(res, 'Song not found', 404, 'SONG_NOT_FOUND');
    }

    song.adminPlaybackEnabled = typeof enabled === 'boolean' ? enabled : !song.adminPlaybackEnabled;
    await song.save();
    invalidateDiscoveryCache();

    const sanitized = sanitizeSongForAudience(song, req.user);
    return apiSuccess(res, { song: sanitized }, `Track "${song.title}" playback ${song.adminPlaybackEnabled ? 'enabled' : 'disabled'} successfully`);
  } catch (error) {
    next(error);
  }
};

// @desc    Bulk enable or disable playback availability for songs
// @route   POST /api/admin/songs/bulk-playback-toggle
// @access  Admin
export const bulkToggleSongPlayback = async (req, res, next) => {
  try {
    const { songIds, enabled } = req.body;
    if (!Array.isArray(songIds) || songIds.length === 0) {
      return apiError(res, 'songIds array is required', 400, 'INVALID_SONG_IDS');
    }
    if (typeof enabled !== 'boolean') {
      return apiError(res, 'enabled boolean is required', 400, 'INVALID_ENABLED_VALUE');
    }

    const result = await Song.updateMany(
      { _id: { $in: songIds } },
      { $set: { adminPlaybackEnabled: enabled } }
    );

    invalidateDiscoveryCache();

    return apiSuccess(res, {
      modifiedCount: result.modifiedCount,
      enabled,
      songIds
    }, `${result.modifiedCount} tracks ${enabled ? 'enabled' : 'disabled'} for playback`);
  } catch (error) {
    next(error);
  }
};

// @desc    Get songs with detailed playback sources and statistics
// @route   GET /api/admin/songs/playback-sources
// @access  Admin
export const getSongPlaybackSources = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = (req.query.filter || 'all').toLowerCase().trim();
    const search = (req.query.search || '').trim();

    // 1. Calculate overall source statistics across entire catalogue
    const [totalSongs, youtubeAvailableCount, directAudioAvailableCount, bothAvailableCount, neitherAvailableCount] =
      await Promise.all([
        Song.countDocuments(),
        Song.countDocuments({
          youtubeVideoId: { $exists: true, $ne: null, $type: 'string', $regex: /^[a-zA-Z0-9_-]{11}$/ },
          'playbackSources.youtube.enabled': { $ne: false },
        }),
        Song.countDocuments({
          $or: [
            { audioUrl: { $exists: true, $ne: null, $type: 'string', $regex: /^https?:\/\/.+/ } },
            { streamUrl: { $exists: true, $ne: null, $type: 'string', $regex: /^https?:\/\/.+/ } },
          ],
          'playbackSources.directAudio.enabled': { $ne: false },
        }),
        Song.countDocuments({
          youtubeVideoId: { $exists: true, $ne: null, $type: 'string', $regex: /^[a-zA-Z0-9_-]{11}$/ },
          'playbackSources.youtube.enabled': { $ne: false },
          $or: [
            { audioUrl: { $exists: true, $ne: null, $type: 'string', $regex: /^https?:\/\/.+/ } },
            { streamUrl: { $exists: true, $ne: null, $type: 'string', $regex: /^https?:\/\/.+/ } },
          ],
          'playbackSources.directAudio.enabled': { $ne: false },
        }),
        Song.countDocuments({
          $or: [
            {
              $and: [
                { $or: [{ youtubeVideoId: null }, { youtubeVideoId: '' }, { youtubeVideoId: { $exists: false } }] },
                { $or: [{ audioUrl: null }, { audioUrl: '' }, { audioUrl: { $exists: false } }] },
                { $or: [{ streamUrl: null }, { streamUrl: '' }, { streamUrl: { $exists: false } }] },
              ],
            },
            {
              'playbackSources.youtube.enabled': false,
              'playbackSources.directAudio.enabled': false,
            },
          ],
        }),
      ]);

    // 2. Build query filter
    const query = {};

    if (search) {
      const escaped = escapeRegex(search);
      query.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { artist: { $regex: escaped, $options: 'i' } },
        { youtubeVideoId: { $regex: escaped, $options: 'i' } },
      ];
    }

    if (filter === 'both') {
      query.youtubeVideoId = { $exists: true, $ne: null, $type: 'string', $regex: /^[a-zA-Z0-9_-]{11}$/ };
      query['playbackSources.youtube.enabled'] = { $ne: false };
      query.$or = [
        { audioUrl: { $exists: true, $ne: null, $type: 'string', $regex: /^https?:\/\/.+/ } },
        { streamUrl: { $exists: true, $ne: null, $type: 'string', $regex: /^https?:\/\/.+/ } },
      ];
      query['playbackSources.directAudio.enabled'] = { $ne: false };
    } else if (filter === 'youtube_only') {
      query.youtubeVideoId = { $exists: true, $ne: null, $type: 'string', $regex: /^[a-zA-Z0-9_-]{11}$/ };
      query['playbackSources.youtube.enabled'] = { $ne: false };
      query.$and = [
        { $or: [{ audioUrl: null }, { audioUrl: '' }, { audioUrl: { $exists: false } }, { 'playbackSources.directAudio.enabled': false }] },
        { $or: [{ streamUrl: null }, { streamUrl: '' }, { streamUrl: { $exists: false } }, { 'playbackSources.directAudio.enabled': false }] },
      ];
    } else if (filter === 'direct_audio_only') {
      query.$or = [
        { audioUrl: { $exists: true, $ne: null, $type: 'string', $regex: /^https?:\/\/.+/ } },
        { streamUrl: { $exists: true, $ne: null, $type: 'string', $regex: /^https?:\/\/.+/ } },
      ];
      query['playbackSources.directAudio.enabled'] = { $ne: false };
      query.$and = [
        { $or: [{ youtubeVideoId: null }, { youtubeVideoId: '' }, { youtubeVideoId: { $exists: false } }, { 'playbackSources.youtube.enabled': false }] },
      ];
    } else if (filter === 'neither') {
      query.$or = [
        {
          $and: [
            { $or: [{ youtubeVideoId: null }, { youtubeVideoId: '' }, { youtubeVideoId: { $exists: false } }] },
            { $or: [{ audioUrl: null }, { audioUrl: '' }, { audioUrl: { $exists: false } }] },
            { $or: [{ streamUrl: null }, { streamUrl: '' }, { streamUrl: { $exists: false } }] },
          ],
        },
        {
          'playbackSources.youtube.enabled': false,
          'playbackSources.directAudio.enabled': false,
        },
      ];
    } else if (filter === 'disabled') {
      query.$or = [
        { 'playbackSources.youtube.enabled': false },
        { 'playbackSources.directAudio.enabled': false },
        { adminPlaybackEnabled: false },
      ];
    }

    const [filteredTotal, songs] = await Promise.all([
      Song.countDocuments(query),
      Song.find(query)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const sanitizedSongs = songs.map((s) => sanitizeSongForAudience(s, req.user));

    return apiSuccess(res, {
      statistics: {
        totalSongs,
        youtubeAvailableCount,
        directAudioAvailableCount,
        bothAvailableCount,
        neitherAvailableCount,
      },
      songs: sanitizedSongs,
      pagination: {
        page,
        limit,
        total: filteredTotal,
        pages: Math.ceil(filteredTotal / limit) || 1,
      },
    }, 'Song playback sources retrieved successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    Update playback sources for an individual song
// @route   PUT /api/admin/songs/:id/playback-source
// @access  Admin
export const updateSongPlaybackSource = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      youtubeEnabled,
      directAudioEnabled,
      youtubeVideoId,
      audioUrl,
      preferredSource,
    } = req.body;

    const song = await Song.findById(id);
    if (!song) {
      return apiError(res, 'Song not found', 404, 'SONG_NOT_FOUND');
    }

    if (!song.playbackSources) {
      song.playbackSources = {
        youtube: { enabled: true, videoId: song.youtubeVideoId || null, status: 'available' },
        directAudio: { enabled: true, audioUrl: song.audioUrl || song.streamUrl || null, status: 'available' },
        preferredSource: 'auto',
      };
    }

    if (typeof youtubeEnabled === 'boolean') {
      song.playbackSources.youtube.enabled = youtubeEnabled;
    }

    if (typeof directAudioEnabled === 'boolean') {
      song.playbackSources.directAudio.enabled = directAudioEnabled;
    }

    if (typeof youtubeVideoId === 'string') {
      const cleanVid = youtubeVideoId.trim();
      if (cleanVid.length > 0 && !/^[a-zA-Z0-9_-]{11}$/.test(cleanVid)) {
        return apiError(res, 'Invalid YouTube Video ID format (must be 11 characters)', 400, 'INVALID_VIDEO_ID');
      }
      song.youtubeVideoId = cleanVid || null;
      song.playbackSources.youtube.videoId = cleanVid || null;
      if (cleanVid) {
        song.playbackSources.youtube.status = 'available';
        song.playbackSources.youtube.errorMessage = null;
      }
    }

    if (typeof audioUrl === 'string') {
      const cleanUrl = audioUrl.trim();
      if (cleanUrl.length > 0 && !cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
        return apiError(res, 'Audio URL must be a valid HTTP/HTTPS URL', 400, 'INVALID_AUDIO_URL');
      }
      song.audioUrl = cleanUrl || song.audioUrl;
      song.streamUrl = cleanUrl || song.streamUrl;
      song.playbackSources.directAudio.audioUrl = cleanUrl || null;
      if (cleanUrl) {
        song.playbackSources.directAudio.status = 'available';
        song.playbackSources.directAudio.errorMessage = null;
      }
    }

    if (preferredSource && ['auto', 'youtube', 'direct_audio'].includes(preferredSource)) {
      song.playbackSources.preferredSource = preferredSource;
    }

    await song.save();
    invalidateDiscoveryCache();

    const sanitized = sanitizeSongForAudience(song, req.user);
    return apiSuccess(res, { song: sanitized }, `Playback sources updated for "${song.title}"`);
  } catch (error) {
    next(error);
  }
};

// @desc    Validate a specific playback source reachability before enabling
// @route   POST /api/admin/songs/:id/validate-source
// @access  Admin
export const validateSongSource = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { source } = req.body; // 'youtube' | 'direct_audio'

    if (!['youtube', 'direct_audio'].includes(source)) {
      return apiError(res, 'source must be "youtube" or "direct_audio"', 400, 'INVALID_SOURCE_TYPE');
    }

    const song = await Song.findById(id);
    if (!song) {
      return apiError(res, 'Song not found', 404, 'SONG_NOT_FOUND');
    }

    if (!song.playbackSources) {
      song.playbackSources = {
        youtube: { enabled: true, videoId: song.youtubeVideoId || null, status: 'available' },
        directAudio: { enabled: true, audioUrl: song.audioUrl || song.streamUrl || null, status: 'available' },
        preferredSource: 'auto',
      };
    }

    if (source === 'youtube') {
      const vid = song.youtubeVideoId || song.playbackSources.youtube?.videoId;
      if (!vid || vid.length !== 11) {
        return apiError(res, 'No valid 11-character YouTube video ID to validate', 400, 'NO_VIDEO_ID');
      }

      const probe = await verifyYouTubeVideo(vid);
      song.playbackSources.youtube.lastCheckedAt = new Date();
      if (probe.isValid && probe.embeddable) {
        song.playbackSources.youtube.status = 'available';
        song.playbackSources.youtube.errorMessage = null;
        await song.save();
        return apiSuccess(res, {
          source: 'youtube',
          valid: true,
          status: 'available',
          probe,
        }, `YouTube source verified active and embeddable.`);
      } else {
        song.playbackSources.youtube.status = 'error';
        song.playbackSources.youtube.errorMessage = probe.message;
        await song.save();
        return apiSuccess(res, {
          source: 'youtube',
          valid: false,
          status: 'error',
          probe,
        }, `YouTube validation failed: ${probe.message}`);
      }
    }

    if (source === 'direct_audio') {
      const url = song.audioUrl || song.streamUrl || song.playbackSources.directAudio?.audioUrl;
      if (!url || !url.startsWith('http')) {
        return apiError(res, 'No audio stream URL to validate', 400, 'NO_AUDIO_URL');
      }

      try {
        const response = await axios.head(url, {
          timeout: 6000,
          headers: { 'User-Agent': 'VASUFY-Admin-Validator/1.0', Range: 'bytes=0-1024' },
          maxRedirects: 5,
        });
        const contentType = (response.headers['content-type'] || '').toLowerCase();
        const isAudio = contentType.includes('audio') || contentType.includes('mpeg') || contentType.includes('octet-stream') || response.status === 206 || response.status === 200;

        song.playbackSources.directAudio.lastCheckedAt = new Date();
        if (isAudio) {
          song.playbackSources.directAudio.status = 'available';
          song.playbackSources.directAudio.errorMessage = null;
          await song.save();
          return apiSuccess(res, {
            source: 'direct_audio',
            valid: true,
            status: 'available',
            contentType,
            statusCode: response.status,
          }, `Direct Audio stream reachable and responding.`);
        } else {
          song.playbackSources.directAudio.status = 'error';
          song.playbackSources.directAudio.errorMessage = `Unexpected Content-Type: ${contentType}`;
          await song.save();
          return apiSuccess(res, {
            source: 'direct_audio',
            valid: false,
            status: 'error',
            contentType,
            statusCode: response.status,
          }, `Direct Audio stream returned non-audio content.`);
        }
      } catch (err) {
        song.playbackSources.directAudio.lastCheckedAt = new Date();
        song.playbackSources.directAudio.status = 'error';
        song.playbackSources.directAudio.errorMessage = err.message;
        await song.save();
        return apiSuccess(res, {
          source: 'direct_audio',
          valid: false,
          status: 'error',
          errorMessage: err.message,
        }, `Direct Audio validation failed: ${err.message}`);
      }
    }
  } catch (error) {
    next(error);
  }
};

// =====================================================================
// Hindi Catalogue Expansion Engine Endpoints
// =====================================================================

import {
  getHindiDiscoveryStatus as getHindiStatusService,
  discoverHindiCandidates as discoverHindiCandidatesService,
  validateCandidateStreams as validateCandidateStreamsService,
  importHindiCandidatesBatch as importHindiCandidatesBatchService
} from '../services/hindiDiscoveryEngine.js';

// @desc    Get Hindi Catalogue discovery status & 2,000 target gap
// @route   GET /api/admin/hindi-discovery/status
// @access  Admin
export const getHindiDiscoveryStatusController = async (req, res, next) => {
  try {
    const status = await getHindiStatusService();
    return apiSuccess(res, status, 'Hindi discovery status retrieved successfully.');
  } catch (error) {
    next(error);
  }
};

// @desc    Run read-only discovery of Hindi song candidates
// @route   POST /api/admin/hindi-discovery/discover
// @access  Admin
export const discoverHindiCandidatesController = async (req, res, next) => {
  try {
    const { forceRefresh = false, sampleSize = 2500 } = req.body || {};
    const result = await discoverHindiCandidatesService({
      forceRefresh: Boolean(forceRefresh),
      sampleSize: Math.min(5000, Math.max(10, Number(sampleSize) || 2500))
    });
    return apiSuccess(res, result, `Discovered ${result.candidates.length} Hindi song candidates.`);
  } catch (error) {
    next(error);
  }
};

// @desc    Validate a sample of candidate streams
// @route   POST /api/admin/hindi-discovery/validate-sample
// @access  Admin
export const validateHindiCandidatesSampleController = async (req, res, next) => {
  try {
    const { candidates = [], sampleLimit = 10 } = req.body || {};
    const results = await validateCandidateStreamsService(candidates, sampleLimit);
    return apiSuccess(res, { results }, 'Sample stream validation completed.');
  } catch (error) {
    next(error);
  }
};

// @desc    Batch import verified Hindi candidates into MongoDB
// @route   POST /api/admin/hindi-discovery/import-batch
// @access  Admin
export const importHindiCandidatesBatchController = async (req, res, next) => {
  try {
    const { batchSize = 1927, candidates = null } = req.body || {};
    const result = await importHindiCandidatesBatchService({
      batchSize: Number(batchSize) || 1927,
      candidates
    });
    return apiSuccess(res, result, `Batch ingestion complete. ${result.insertedCount} songs imported.`);
  } catch (error) {
    next(error);
  }
};

