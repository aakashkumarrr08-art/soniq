import { sanitizeSongListForAudience } from "../services/playbackAuthService.js";
import mongoose from 'mongoose';
import { Album } from '../models/Album.js';
import { Song } from '../models/Song.js';
import { apiSuccess, apiError } from '../utils/formatters.js';

export const getAlbums = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const { search, q, genre, sort } = req.query;
    const query = {};

    const searchTerm = (search || q || '').trim();
    if (searchTerm) {
      const regex = new RegExp(searchTerm, 'i');
      query.$or = [{ title: regex }, { artist: regex }, { genre: regex }];
    }

    if (genre && genre !== 'All' && genre !== 'all') {
      query.genre = new RegExp('^' + genre.trim() + '$', 'i');
    }

    let sortObj = { releaseDate: -1, createdAt: -1 };
    if (sort) {
      const s = sort.toLowerCase().trim();
      if (s === 'title' || s === 'name') sortObj = { title: 1 };
      else if (s === 'artist') sortObj = { artist: 1 };
      else if (s === 'latest' || s === 'recent') sortObj = { releaseDate: -1 };
    }

    const total = await Album.countDocuments(query);
    const albums = await Album.find(query)
      .sort(sortObj)
      .skip(skip)
      .limit(limit);

    // Compute track count and songs for each album
    const albumsWithCounts = await Promise.all(
      albums.map(async (alb) => {
        const count = await Song.countDocuments({
          $or: [{ album: alb._id }, { albumTitle: alb.title }]
        });
        const albObj = alb.toJSON();
        albObj.tracksCount = count || alb.totalTracks || 0;
        return albObj;
      })
    );

    return apiSuccess(res, {
      albums: albumsWithCounts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const getAlbumById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let album = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      album = await Album.findById(id).populate('artistId');
    }

    if (!album) {
      const decodedTitle = decodeURIComponent(id).replace(/^album-/, '').trim();
      album = await Album.findOne({
        title: new RegExp('^' + decodedTitle + '$', 'i')
      }).populate('artistId');
    }

    // Fallback: check if songs by this albumTitle exist in Song collection
    if (!album) {
      const decodedTitle = decodeURIComponent(id).replace(/^album-/, '').trim();
      const albumSongs = await Song.find({
        albumTitle: new RegExp('^' + decodedTitle + '$', 'i')
      }).limit(20);

      if (albumSongs.length > 0) {
        const firstSong = albumSongs[0];
        album = {
          _id: 'album-' + encodeURIComponent(firstSong.albumTitle),
          id: 'album-' + encodeURIComponent(firstSong.albumTitle),
          title: firstSong.albumTitle,
          artist: firstSong.artist,
          coverImage: firstSong.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
          releaseDate: firstSong.createdAt || new Date(),
          genre: firstSong.genre || 'Music',
          totalTracks: albumSongs.length,
          tracksCount: albumSongs.length,
        };
      }
    }

    if (!album) {
      return apiError(res, 'Album not found', 404, 'ALBUM_NOT_FOUND');
    }

    // Safely query tracks: only include album._id if valid ObjectId
    const trackMatchConditions = [{ albumTitle: new RegExp('^' + album.title + '$', 'i') }];
    if (mongoose.Types.ObjectId.isValid(album._id)) {
      trackMatchConditions.push({ album: album._id });
    }

    // Fetch all tracks belonging to this album
    const rawTracks = await Song.find({
      audioUrl: { $exists: true, $ne: '' },
      verificationStatus: { $ne: 'restricted' },
      $or: trackMatchConditions,
    }).sort({ createdAt: 1 });

    const tracks = sanitizeSongListForAudience(rawTracks, req.user);

    return apiSuccess(res, {
      album,
      tracks,
    });
  } catch (error) {
    next(error);
  }
};
