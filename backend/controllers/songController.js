import axios from 'axios';
import { executeUnifiedSearch, getDiscoveryCatalog, CANONICAL_OFFICIAL_YOUTUBE_TRACKS, mapCanonicalToSong } from '../services/unifiedSearchService.js';
import { verifyYouTubeVideo } from '../services/youtubeVerificationService.js';
import { authorizeTrackPlayback, sanitizeSongForAudience, sanitizeSongListForAudience } from "../services/playbackAuthService.js";
import { recordPlaybackAnalytics } from "../services/analyticsService.js";
import { REAL_POPULAR_ARTISTS } from "../services/popularArtistsData.js";
import mongoose from 'mongoose';
import { Song } from '../models/Song.js';
import { Artist } from '../models/Artist.js';
import { Album } from '../models/Album.js';
import { RecentlyPlayed } from '../models/RecentlyPlayed.js';
import { apiSuccess, apiError } from '../utils/formatters.js';
import { escapeRegex } from '../utils/regex.js';
import { SUPPORTED_LANGUAGES, normalizeLanguage } from '../utils/language.js';

export { escapeRegex, SUPPORTED_LANGUAGES, normalizeLanguage };

/**
 * @desc    Get songs with pagination, search, genre, language & sort filters
 * @route   GET /api/songs
 * @access  Public
 */
export const getSongs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const { search, q, genre, language, sort, verificationStatus, era, releaseYear, yearMin, yearMax } = req.query;

    const andConditions = [
      // Must have valid, non-empty audio stream or YouTube ID
      { $or: [{ audioUrl: { $exists: true, $ne: '' } }, { youtubeVideoId: { $exists: true, $nin: [null, ''] } }] }
    ];

    // Genre filter (case-insensitive regex match, ignoring 'All'/'all')
    if (genre && genre !== 'All' && genre !== 'all') {
      andConditions.push({ genre: new RegExp('^' + escapeRegex(genre.trim()) + '$', 'i') });
    }

    let canonicalLang = null;
    // Language filter (case-insensitive regex match, ignoring 'All'/'all')
    if (language && language !== 'All' && language !== 'all') {
      canonicalLang = normalizeLanguage(language);
      if (canonicalLang === 'Unknown') {
        andConditions.push({
          $or: [
            { language: new RegExp('^unknown$', 'i') },
            { language: null },
            { language: '' }
          ]
        });
      } else {
        andConditions.push({ language: new RegExp('^' + escapeRegex(canonicalLang) + '$', 'i') });
      }
    }

    // Era-based discovery filter (2000-2009, 2010-2019, 2020-2026, unknown/historical)
    if (era && era !== 'All' && era !== 'all') {
      const eraNorm = String(era).trim().toLowerCase();
      if (eraNorm === '2000-2009' || eraNorm === '2000s') {
        andConditions.push({
          $or: [
            { era: '2000-2009' },
            { era: { $in: [null, ''] }, releaseYear: { $gte: 2000, $lte: 2009 } }
          ]
        });
      } else if (eraNorm === '2010-2019' || eraNorm === '2010s') {
        andConditions.push({
          $or: [
            { era: '2010-2019' },
            { era: { $in: [null, ''] }, releaseYear: { $gte: 2010, $lte: 2019 } }
          ]
        });
      } else if (eraNorm === '2020-2026' || eraNorm === '2020s' || eraNorm === 'modern') {
        andConditions.push({
          $or: [
            { era: '2020-2026' },
            { era: { $in: [null, ''] }, releaseYear: { $gte: 2020, $lte: 2026 } }
          ]
        });
      } else if (eraNorm === 'unknown' || eraNorm === 'historical' || eraNorm === 'vintage' || eraNorm === 'pre_2000' || eraNorm === 'pre-2000') {
        andConditions.push({
          $or: [
            { era: 'unknown' },
            { era: 'historical' },
            { era: 'PRE_2000' },
            { releaseYear: { $exists: false } },
            { releaseYear: null },
            { releaseYear: { $lt: 2000 } }
          ]
        });
      }
    }

    // Specific releaseYear filter or year range
    if (releaseYear && !isNaN(parseInt(releaseYear, 10))) {
      const yr = parseInt(releaseYear, 10);
      andConditions.push({ releaseYear: yr });
    } else if (yearMin || yearMax) {
      const yrFilter = {};
      if (yearMin && !isNaN(parseInt(yearMin, 10))) yrFilter.$gte = parseInt(yearMin, 10);
      if (yearMax && !isNaN(parseInt(yearMax, 10))) yrFilter.$lte = parseInt(yearMax, 10);
      if (Object.keys(yrFilter).length > 0) {
        andConditions.push({ releaseYear: yrFilter });
      }
    }

    // Verification status filter (optional)
    if (verificationStatus && verificationStatus !== 'all') {
      andConditions.push({ verificationStatus });
    } else {
      // In public discovery mode, filter out restricted playback tracks
      const isPublic = !req.user || req.user.role !== 'admin';
      if (isPublic) {
        andConditions.push({ verificationStatus: { $ne: 'restricted' } });
      }
    }

    // Search query filter (search across title, artist, albumTitle, genre, language)
    const searchTerm = (search || q || '').trim();
    if (searchTerm) {
      const searchRegex = new RegExp(escapeRegex(searchTerm), 'i');
      andConditions.push({
        $or: [
          { title: searchRegex },
          { artist: searchRegex },
          { albumTitle: searchRegex },
          { genre: searchRegex },
          { language: searchRegex },
          { officialLabel: searchRegex },
          { youtubeChannel: searchRegex },
        ]
      });
    }

    const query = andConditions.length > 1 ? { $and: andConditions } : andConditions[0];

    // Sorting logic - realPlays drives genuine popularity rankings (with _id tiebreaker for stable pagination)
    let sortObj = { createdAt: -1, _id: 1 };
    if (sort) {
      const s = sort.toLowerCase().trim();
      if (s === 'popular' || s === 'trending' || s === 'plays') {
        sortObj = { realPlays: -1, likesCount: -1, _id: 1 };
      } else if (s === 'latest' || s === 'recent' || s === 'newest') {
        sortObj = { createdAt: -1, _id: 1 };
      } else if (s === 'title' || s === 'name') {
        sortObj = { title: 1, _id: 1 };
      } else if (s === 'artist') {
        sortObj = { artist: 1, _id: 1 };
      } else if (s === 'likes') {
        sortObj = { likesCount: -1, realPlays: -1, _id: 1 };
      }
    }

    // Deduplicate canonical in-memory tracks against persisted MongoDB records
    // MongoDB is the authoritative single source of truth for catalogue songs
    let unpersistedCanonical = [];
    if (canonicalLang && canonicalLang !== 'Unknown') {
      const canonicalMatches = CANONICAL_OFFICIAL_YOUTUBE_TRACKS
        .filter(t => {
          const tLang = normalizeLanguage(t.language);
          if (tLang !== canonicalLang) return false;
          if (genre && genre !== 'All' && genre !== 'all') {
            if ((t.genre || '').toLowerCase() !== genre.toLowerCase()) return false;
          }
          if (searchTerm) {
            const st = searchTerm.toLowerCase();
            const inTitle = (t.title || '').toLowerCase().includes(st);
            const inArtist = (t.artist || '').toLowerCase().includes(st);
            const inAlbum = (t.albumTitle || '').toLowerCase().includes(st);
            if (!inTitle && !inArtist && !inAlbum) return false;
          }
          return true;
        })
        .map(mapCanonicalToSong);

      if (canonicalMatches.length > 0) {
        const matchedVideoIds = canonicalMatches.map(c => c.youtubeVideoId || c.videoId).filter(Boolean);
        const existingDocs = await Song.find({
          $or: [
            { youtubeVideoId: { $in: matchedVideoIds } },
            { sourceTrackId: { $in: matchedVideoIds } }
          ]
        }).select('youtubeVideoId sourceTrackId').lean();

        const existingVids = new Set(existingDocs.map(d => d.youtubeVideoId || d.sourceTrackId).filter(Boolean));
        unpersistedCanonical = canonicalMatches.filter(c => !existingVids.has(c.youtubeVideoId || c.videoId));
      }
    }

    if (unpersistedCanonical.length > 0) {
      const dbSongsRaw = await Song.find(query).sort(sortObj);
      const sanitizedDbSongs = sanitizeSongListForAudience(dbSongsRaw, req.user);
      const allSongs = [...unpersistedCanonical, ...sanitizedDbSongs];
      const total = allSongs.length;
      const songs = allSongs.slice(skip, skip + limit);

      return apiSuccess(res, {
        songs,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      });
    }

    const total = await Song.countDocuments(query);
    const rawSongs = await Song.find(query)
      .sort(sortObj)
      .skip(skip)
      .limit(limit);

    const songs = sanitizeSongListForAudience(rawSongs, req.user);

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

/**
 * @desc    Get trending songs (ordered by plays and likes)
 * @route   GET /api/songs/trending
 * @access  Public
 */
export const getTrending = async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const trending = await Song.find({
      $or: [{ audioUrl: { $exists: true, $ne: '' } }, { youtubeVideoId: { $exists: true, $ne: null, $ne: '' } }],
      verificationStatus: 'verified',
      playbackPermitted: true,
    })
      .sort({ realPlays: -1, likesCount: -1, createdAt: -1 })
      .limit(limit);

    const songs = sanitizeSongListForAudience(trending, req.user);

    return apiSuccess(res, { songs });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get new releases (newest added songs)
 * @route   GET /api/songs/new-releases
 * @access  Public
 */
export const getNewReleases = async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const { genre, language } = req.query;

    const query = {
      $or: [{ audioUrl: { $exists: true, $ne: '' } }, { youtubeVideoId: { $exists: true, $nin: [null, ''] } }],
      verificationStatus: { $ne: 'restricted' },
      playbackPermitted: { $ne: false }
    };

    if (genre && genre !== 'All' && genre !== 'all') {
      query.genre = new RegExp('^' + escapeRegex(genre.trim()) + '$', 'i');
    }

    if (language && language !== 'All' && language !== 'all') {
      query.language = new RegExp('^' + escapeRegex(language.trim()) + '$', 'i');
    }

    const rawSongs = await Song.find(query)
      .sort({ createdAt: -1 })
      .limit(limit);

    const songs = sanitizeSongListForAudience(rawSongs, req.user);

    return apiSuccess(res, { songs });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get distinct genres with track counts & cover art
 * @route   GET /api/songs/genres
 * @access  Public
 */
export const getGenres = async (req, res, next) => {
  try {
    const genreAgg = await Song.aggregate([
      { $match: { $or: [{ audioUrl: { $exists: true, $ne: '' } }, { youtubeVideoId: { $exists: true, $ne: null, $ne: '' } }], genre: { $exists: true, $ne: '' } } },
      {
        $group: {
          _id: '$genre',
          count: { $sum: 1 },
          coverImage: { $first: '$coverImage' }
        }
      },
      { $sort: { count: -1, _id: 1 } }
    ]);

    const genres = genreAgg.map(g => ({
      name: g._id,
      count: g.count,
      coverImage: g.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80'
    }));

    return apiSuccess(res, { genres });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get catalogue languages and supported language filters with track counts
 * @route   GET /api/songs/languages
 * @access  Public
 */
export const getLanguages = async (req, res, next) => {
  try {
    const isPublic = !req.user || req.user.role !== 'admin';
    const matchCond = {
      $or: [{ audioUrl: { $exists: true, $ne: '' } }, { youtubeVideoId: { $exists: true, $ne: null, $ne: '' } }]
    };
    if (isPublic) {
      matchCond.verificationStatus = { $ne: 'restricted' };
    }

    const langAgg = await Song.aggregate([
      { $match: matchCond },
      {
        $group: {
          _id: { $ifNull: ['$language', 'Unknown'] },
          count: { $sum: 1 },
          coverImage: { $first: '$coverImage' }
        }
      },
      { $sort: { count: -1 } }
    ]);

    const activeMap = new Map();
    langAgg.forEach(l => {
      const name = (l._id || 'Unknown').trim();
      activeMap.set(name.toLowerCase(), { name, count: l.count, coverImage: l.coverImage });
    });

    // Ensure cover images are populated, but do NOT increment MongoDB catalogue counts
    // MongoDB aggregation is the single source of truth for catalogue language counts
    for (const track of CANONICAL_OFFICIAL_YOUTUBE_TRACKS) {
      const lang = normalizeLanguage(track.language) || 'Unknown';
      const key = lang.toLowerCase();
      const existing = activeMap.get(key);
      const trackCover = track.videoId ? `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg` : null;
      if (existing) {
        if (!existing.coverImage && trackCover) {
          existing.coverImage = trackCover;
        }
      } else {
        activeMap.set(key, {
          name: lang,
          count: 0,
          coverImage: trackCover
        });
      }
    }

    const activeLanguages = Array.from(activeMap.values());

    // Curated high-quality cover images for regional / international languages
    const DEFAULT_LANGUAGE_COVERS = {
      hindi: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
      english: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80',
      punjabi: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=600&q=80',
      bhojpuri: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?auto=format&fit=crop&w=600&q=80',
      haryanvi: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
      tamil: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=600&q=80',
      telugu: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=600&q=80',
      malayalam: 'https://images.unsplash.com/photo-1445985543468-7948f99822b2?auto=format&fit=crop&w=600&q=80',
      kannada: 'https://images.unsplash.com/photo-1487180144351-b8472da7d491?auto=format&fit=crop&w=600&q=80',
      marathi: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=600&q=80',
      bengali: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?auto=format&fit=crop&w=600&q=80',
      gujarati: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=600&q=80',
      assamese: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=600&q=80',
      urdu: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
      korean: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=600&q=80',
      japanese: 'https://images.unsplash.com/photo-1528164344705-475426879c0d?auto=format&fit=crop&w=600&q=80',
      spanish: 'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=600&q=80',
      arabic: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=600&q=80',
      unknown: 'https://images.unsplash.com/photo-1445985543468-7948f99822b2?auto=format&fit=crop&w=600&q=80'
    };

    // Build supported languages matrix
    const supportedLanguages = SUPPORTED_LANGUAGES.map(lang => {
      const match = activeMap.get(lang.toLowerCase());
      const defaultCover = DEFAULT_LANGUAGE_COVERS[lang.toLowerCase()] || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80';
      return {
        name: lang,
        count: match ? match.count : 0,
        coverImage: match?.coverImage || defaultCover
      };
    });

    return apiSuccess(res, {
      languages: activeLanguages,
      supportedLanguages
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Search catalog for songs, artists, and albums
 * @route   GET /api/songs/search
 * @access  Public
 */
export const searchCatalog = async (req, res, next) => {
  try {
    const query = (req.query.q || req.query.query || '').trim();
    if (!query) {
      return apiSuccess(res, { query: '', songs: [], artists: [], albums: [], topResult: null });
    }

    const escapedQuery = escapeRegex(query);
    const regex = new RegExp(escapedQuery, 'i');

    const [songs, artists, albums] = await Promise.all([
      Song.find({
        $and: [
          {
            $or: [
              { audioUrl: { $exists: true, $ne: '' } },
              { youtubeVideoId: { $exists: true, $nin: [null, ''] } }
            ]
          },
          { verificationStatus: { $ne: 'restricted' } },
          { playbackPermitted: { $ne: false } },
          {
            $or: [
              { title: regex },
              { artist: regex },
              { albumTitle: regex },
              { genre: regex },
              { language: regex },
              { officialLabel: regex },
              { youtubeChannel: regex }
            ]
          }
        ]
      }).limit(15),
      Artist.find({
        $or: [{ name: regex }, { genres: regex }, { bio: regex }],
      }).limit(6),
      Album.find({
        $or: [{ title: regex }, { artist: regex }, { genre: regex }],
      }).limit(6),
    ]);

    const sanitizedSongs = sanitizeSongListForAudience(songs, req.user);

    // Also match canonical popular artists
    const matchedRealArtists = REAL_POPULAR_ARTISTS.filter(a =>
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      a.genre.toLowerCase().includes(query.toLowerCase()) ||
      (Array.isArray(a.roles) && a.roles.some(r => r.toLowerCase().includes(query.toLowerCase())))
    );

    const mergedArtists = [...matchedRealArtists, ...artists];

    let topResult = null;
    const exactArtist = mergedArtists.find(a => a.name.toLowerCase() === query.toLowerCase());
    if (exactArtist) {
      topResult = { type: 'artist', item: exactArtist };
    } else if (sanitizedSongs.length > 0) {
      const exactTitleSong = sanitizedSongs.find(s => s.title.toLowerCase() === query.toLowerCase());
      topResult = exactTitleSong ? { type: 'song', item: exactTitleSong } : { type: 'song', item: sanitizedSongs[0] };
    } else if (mergedArtists.length > 0) {
      topResult = { type: 'artist', item: mergedArtists[0] };
    } else if (albums.length > 0) {
      topResult = { type: 'album', item: albums[0] };
    }

    return apiSuccess(res, {
      query,
      topResult,
      songs: sanitizedSongs,
      artists: mergedArtists,
      albums,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get song by ID with related songs
 * @route   GET /api/songs/:id
 * @access  Public
 */
export const getSongById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let rawSong = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      rawSong = await Song.findById(id);
    }

    if (!rawSong) {
      rawSong = await Song.findOne({
        $or: [
          { sourceTrackId: id },
          { sourceId: id }
        ]
      });
    }

    if (!rawSong) {
      return apiError(res, 'Song not found', 404, 'SONG_NOT_FOUND');
    }

    // Fetch related songs (same genre or same artist) - excluding restricted
    const rawRelated = await Song.find({
      _id: { $ne: rawSong._id },
      verificationStatus: { $ne: 'restricted' },
      $and: [
        {
          $or: [
            { audioUrl: { $exists: true, $ne: '' } },
            { youtubeVideoId: { $exists: true, $nin: [null, ''] } }
          ]
        },
        {
          $or: [
            { genre: rawSong.genre },
            { artist: rawSong.artist }
          ]
        }
      ]
    })
      .sort({ plays: -1, createdAt: -1 })
      .limit(6);

    const song = sanitizeSongForAudience(rawSong, req.user);
    const relatedTracks = sanitizeSongListForAudience(rawRelated, req.user);

    return apiSuccess(res, { song, relatedTracks });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Register playback for a song
 * @route   POST /api/songs/:id/play
 * @access  Public (Optional auth)
 */
export const playSong = async (req, res, next) => {
  try {
    let song = null;
    if (mongoose.Types.ObjectId.isValid(req.params.id)) {
      song = await Song.findById(req.params.id);
    } else {
      song = await Song.findOne({
        $or: [
          { sourceTrackId: req.params.id },
          { sourceId: req.params.id }
        ]
      });
    }

    if (!song) {
      if (/^(track-\d+|mock-|temp-|client-|local-)/i.test(req.params.id)) {
        return apiSuccess(res, { skipped: true, songId: req.params.id }, 'Synthetic track skipped');
      }
      return apiError(res, 'Song not found', 404, 'SONG_NOT_FOUND');
    }

    // Authorize through central playback authorization service
    const auth = authorizeTrackPlayback(song, req.user);
    if (!auth.authorized) {
      return apiError(
        res,
        auth.message,
        403,
        auth.reason
      );
    }

    const analytics = await recordPlaybackAnalytics(song, req.user);

    return apiSuccess(res, {
      songId: song._id,
      plays: analytics.plays,
      realPlays: analytics.realPlays,
      demoPlays: analytics.demoPlays,
      playbackMethod: auth.playbackMethod
    }, 'Playback registered');
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Unified search across Local, Audius, YouTube, Jamendo, and Archive.org
 * @route   GET /api/songs/unified-search
 * @access  Public
 */
export const unifiedSearch = async (req, res, next) => {
  try {
    const { q, query, genre, language, source, page, limit } = req.query;
    const searchTerm = (q || query || '').trim();
    const result = await executeUnifiedSearch({
      query: searchTerm,
      genre: genre || '',
      language: language || '',
      source: source || 'all',
      page: parseInt(page, 10) || 1,
      limit: parseInt(limit, 10) || 20,
      user: req.user
    });
    return apiSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Verify a track's audio stream or YouTube embed reachability live
 * @route   GET /api/songs/verify-stream
 * @access  Public
 */
export const verifyTrackStream = async (req, res, next) => {
  try {
    const { url, type, videoId } = req.query;
    if (type === 'youtube' || videoId) {
      const vResult = await verifyYouTubeVideo(videoId || url);
      return apiSuccess(res, vResult);
    }
    if (!url) {
      return apiError(res, 'url parameter is required', 400);
    }
    const checkRes = await axios.head(url, {
      timeout: 5000,
      maxRedirects: 5,
      headers: { 'User-Agent': 'VASUFY-Audio-Player/1.0' }
    });
    const ct = (checkRes.headers['content-type'] || '').toLowerCase();
    const isAudio = ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream');
    return apiSuccess(res, {
      reachable: checkRes.status >= 200 && checkRes.status < 400,
      status: checkRes.status,
      contentType: ct,
      isAudio,
      verifiedAt: new Date().toISOString()
    });
  } catch (err) {
    return apiSuccess(res, {
      reachable: false,
      error: err.message,
      verifiedAt: new Date().toISOString()
    });
  }
};

let discoveryCache = null;
let lastDiscoveryFetchTime = 0;
const DISCOVERY_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export const invalidateDiscoveryCache = () => {
  discoveryCache = null;
  lastDiscoveryFetchTime = 0;
};

/**
 * @desc    Get aggregated discovery catalogue for Spotify-style home discovery experience
 * @route   GET /api/songs/discovery
 * @access  Public
 */
export const getDiscovery = async (req, res, next) => {
  try {
    const now = Date.now();
    if (discoveryCache && (now - lastDiscoveryFetchTime < DISCOVERY_CACHE_TTL)) {
      return apiSuccess(res, discoveryCache);
    }
    const catalog = await getDiscoveryCatalog(req.user);
    discoveryCache = catalog;
    lastDiscoveryFetchTime = now;
    return apiSuccess(res, catalog);
  } catch (error) {
    next(error);
  }
};

