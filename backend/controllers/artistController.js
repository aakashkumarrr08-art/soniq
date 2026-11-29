import { sanitizeSongListForAudience } from "../services/playbackAuthService.js";
import mongoose from "mongoose";
import { Artist } from "../models/Artist.js";
import { Song } from "../models/Song.js";
import { Album } from "../models/Album.js";
import { User } from "../models/User.js";
import { RecentlyPlayed } from "../models/RecentlyPlayed.js";
import { apiSuccess, apiError } from "../utils/formatters.js";
import { REAL_POPULAR_ARTISTS, findRealArtist, ARTIST_GENUINE_TRACKS, ARTIST_DISCOGRAPHY } from "../services/popularArtistsData.js";
import { CANONICAL_OFFICIAL_YOUTUBE_TRACKS, mapCanonicalToSong, executeUnifiedSearch } from "../services/unifiedSearchService.js";

/**
 * Calculates unique authenticated listeners for an artist in the last 30 days.
 * Queries the RecentlyPlayed collection for distinct user IDs who played tracks
 * by this artist where playedAt is within [now - 30 days, now].
 * Returns 0 if reliable date info is missing or no plays exist.
 */
export const calculateMonthlyListeners = async (artistName, artistId = null) => {
  try {
    if (!artistName && !artistId) return 0;

    const songMatch = [];
    if (artistName) {
      songMatch.push({ artist: new RegExp("^" + artistName.trim() + "$", "i") });
    }
    if (mongoose.Types.ObjectId.isValid(artistId)) {
      songMatch.push({ artistId });
    }

    const artistSongs = await Song.find({ $or: songMatch }).select("_id");
    if (!artistSongs || artistSongs.length === 0) {
      return 0;
    }

    const songIds = artistSongs.map((s) => s._id);

    // 30 days window [now - 30 days, now]
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Filter using playedAt within [thirtyDaysAgo, now]
    // Use distinct user IDs, not total playback events
    // If reliable date information is missing or out-of-range, it will not match
    const distinctUsers = await RecentlyPlayed.distinct("user", {
      song: { $in: songIds },
      playedAt: { $gte: thirtyDaysAgo, $lte: now },
    });

    if (!Array.isArray(distinctUsers)) {
      return 0;
    }

    // Only count valid, non-null user ObjectIds
    const validUsers = distinctUsers.filter((u) => u && mongoose.Types.ObjectId.isValid(u));
    return validUsers.length;
  } catch (error) {
    console.error("Error calculating monthly listeners:", error);
    return 0;
  }
};

export const getArtists = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const { search, q, genre, sort } = req.query;
    const searchTerm = (search || q || "").trim().toLowerCase();

    // If requesting default/popular artists without a search filter, return real Bollywood & playback icons
    if (!searchTerm && (!genre || genre === "All" || genre === "all") && page === 1) {
      return apiSuccess(res, {
        artists: REAL_POPULAR_ARTISTS.slice(0, limit),
        pagination: { page: 1, limit, total: REAL_POPULAR_ARTISTS.length, pages: 1 }
      });
    }

    // Filter real artists matching search term
    const matchedReal = searchTerm
      ? REAL_POPULAR_ARTISTS.filter(a => a.name.toLowerCase().includes(searchTerm) || a.genre.toLowerCase().includes(searchTerm))
      : REAL_POPULAR_ARTISTS;

    const query = {};
    if (searchTerm) {
      const regex = new RegExp(searchTerm, "i");
      query.$or = [{ name: regex }, { genres: regex }, { bio: regex }];
    }

    if (genre && genre !== "All" && genre !== "all") {
      query.genres = new RegExp("^" + genre.trim() + "$", "i");
    }

    let sortObj = { monthlyListeners: -1, createdAt: -1 };
    if (sort) {
      const s = sort.toLowerCase().trim();
      if (s === "name" || s === "title") sortObj = { name: 1 };
      else if (s === "listeners" || s === "popular") sortObj = { monthlyListeners: -1 };
      else if (s === "latest" || s === "recent") sortObj = { createdAt: -1 };
    }

    const total = await Artist.countDocuments(query);
    const dbArtists = await Artist.find(query)
      .sort(sortObj)
      .skip(skip)
      .limit(limit);

    // Compute track count for each artist
    const artistsWithCounts = await Promise.all(
      dbArtists.map(async (art) => {
        const trackCount = await Song.countDocuments({
          $or: [{ artistId: art._id }, { artist: art.name }]
        });
        const artObj = art.toJSON();
        artObj.trackCount = trackCount;
        return artObj;
      })
    );

    // Prioritize real verified artists first
    const combined = [...matchedReal, ...artistsWithCounts];

    return apiSuccess(res, {
      artists: combined.slice(0, limit),
      pagination: { page, limit, total: total + matchedReal.length, pages: Math.ceil((total + matchedReal.length) / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const getArtistById = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if current user is following this artist
    let isFollowing = false;
    if (req.user && Array.isArray(req.user.followedArtists)) {
      isFollowing = req.user.followedArtists.includes(id) || req.user.followedArtists.includes(id.toLowerCase());
    }

    // Check if matching one of our canonical real artists
    const realArtist = findRealArtist(id);
    if (realArtist) {
      const genuineTracks = ARTIST_GENUINE_TRACKS[realArtist.id] || [];
      const discography = ARTIST_DISCOGRAPHY[realArtist.id] || { albums: [], singles: [] };

      // Map similar artists with their canonical metadata and sample tracks
      const similarArtists = (realArtist.similarArtists || []).map(simId => {
        const found = findRealArtist(simId);
        return found ? {
          id: found.id,
          _id: found._id,
          name: found.name,
          image: found.image,
          genre: found.genre,
          primaryRole: found.primaryRole,
          verified: found.verified,
          tracks: ARTIST_GENUINE_TRACKS[found.id] || []
        } : null;
      }).filter(Boolean);

      if (req.user && Array.isArray(req.user.followedArtists)) {
        isFollowing = req.user.followedArtists.includes(realArtist.id);
      }

      return apiSuccess(res, {
        artist: realArtist,
        tracks: genuineTracks,
        discography,
        albums: discography.albums || [],
        singles: discography.singles || [],
        similarArtists,
        isFollowing
      });
    }

    let artist = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      artist = await Artist.findById(id);
    }

    if (!artist) {
      // Lookup by artist name (exact or case-insensitive)
      const decodedName = decodeURIComponent(id).replace(/^artist-/, "").trim();
      artist = await Artist.findOne({
        name: new RegExp("^" + decodedName + "$", "i")
      });
    }

    // If still not found in Artist collection, check if songs by this artist exist in Song collection
    if (!artist) {
      const decodedName = decodeURIComponent(id).replace(/^artist-/, "").trim();
      const sampleSongs = await Song.find({
        artist: new RegExp("^" + decodedName + "$", "i")
      }).limit(10);

      if (sampleSongs.length > 0) {
        const totalTracks = await Song.countDocuments({
          artist: new RegExp("^" + decodedName + "$", "i")
        });
        const monthlyListeners = await calculateMonthlyListeners(sampleSongs[0].artist);

        // Construct dynamic artist profile
        artist = {
          _id: "artist-" + encodeURIComponent(sampleSongs[0].artist),
          id: "artist-" + encodeURIComponent(sampleSongs[0].artist),
          name: sampleSongs[0].artist,
          bio: "Independent artist on VASUFY with " + totalTracks + " track(s).",
          image: sampleSongs[0].coverImage || "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80",
          monthlyListeners,
          genres: [...new Set(sampleSongs.map((t) => t.genre).filter(Boolean))],
          verified: false,
          isCatalogueArtist: true,
        };
      }
    }

    if (!artist) {
      return apiError(res, "Artist not found", 404, "ARTIST_NOT_FOUND");
    }

    // Safely query songs: only include artistId if it is a valid ObjectId
    const songMatchConditions = [{ artist: new RegExp("^" + artist.name + "$", "i") }];
    if (mongoose.Types.ObjectId.isValid(artist._id)) {
      songMatchConditions.push({ artistId: artist._id });
    }

    // Fetch popular tracks for this artist - sorted strictly by genuine realPlays
    const rawTracks = await Song.find({
      audioUrl: { $exists: true, $ne: "" },
      verificationStatus: { $ne: "restricted" },
      $or: songMatchConditions,
    })
      .sort({ realPlays: -1, likesCount: -1, createdAt: -1 })
      .limit(20);

    const tracks = sanitizeSongListForAudience(rawTracks, req.user);

    // Safely query albums: only include artistId if it is a valid ObjectId
    const albumMatchConditions = [{ artist: new RegExp("^" + artist.name + "$", "i") }];
    if (mongoose.Types.ObjectId.isValid(artist._id)) {
      albumMatchConditions.push({ artistId: artist._id });
    }

    // Fetch albums by this artist
    const albums = await Album.find({
      $or: albumMatchConditions,
    });

    return apiSuccess(res, {
      artist,
      tracks,
      discography: { albums, singles: [] },
      albums,
      singles: [],
      similarArtists: [],
      isFollowing
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Toggles following an artist for authenticated users, with guest support.
 */
export const toggleFollowArtist = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = String(id).toLowerCase().trim().replace(/^artist-/, "");

    if (!req.user) {
      // Guest response: client persists in localStorage
      return apiSuccess(res, {
        guest: true,
        artistId: cleanId,
        message: "Guest follow state updated locally"
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return apiError(res, "User not found", 404, "USER_NOT_FOUND");
    }

    if (!Array.isArray(user.followedArtists)) {
      user.followedArtists = [];
    }

    const index = user.followedArtists.indexOf(cleanId);
    let isFollowing = false;

    if (index > -1) {
      user.followedArtists.splice(index, 1);
      isFollowing = false;
    } else {
      user.followedArtists.push(cleanId);
      isFollowing = true;
    }

    await user.save();

    return apiSuccess(res, {
      isFollowing,
      followedArtists: user.followedArtists,
      artistId: cleanId
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Checks whether an artist is followed by the current user.
 */
export const checkFollowingArtist = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = String(id).toLowerCase().trim().replace(/^artist-/, "");

    if (!req.user || !Array.isArray(req.user.followedArtists)) {
      return apiSuccess(res, { isFollowing: false });
    }

    const isFollowing = req.user.followedArtists.includes(cleanId);
    return apiSuccess(res, { isFollowing });
  } catch (error) {
    next(error);
  }
};
