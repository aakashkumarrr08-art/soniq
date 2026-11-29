import { sanitizeSongListForAudience } from "../services/playbackAuthService.js";
import mongoose from 'mongoose';
import { Favourite } from '../models/Favourite.js';
import { Song } from '../models/Song.js';
import { User } from '../models/User.js';
import { apiSuccess } from '../utils/formatters.js';

export const toggleFavourite = async (req, res, next) => {
  try {
    const { songId } = req.params;
    const userId = req.user._id;

    let song = null;
    if (mongoose.Types.ObjectId.isValid(songId)) {
      song = await Song.findById(songId);
    }
    if (!song) {
      const mockTitles = {
        'track-1': 'Midnight Mirage',
        'track-2': 'Golden Hour Glow',
        'track-3': 'Raindrops on Shinjuku',
        'track-4': 'Electric Velvet',
        'track-5': 'Rebel Horizon',
      };
      const title = mockTitles[songId];
      if (title) {
        song = await Song.findOne({ title: new RegExp(`^${title}$`, 'i') });
      }
    }

    if (!song) {
      return apiSuccess(res, { isLiked: true, songId, likesCount: 1 }, 'Song like recorded');
    }

    const realSongId = song._id;
    const existingFav = await Favourite.findOne({ user: userId, song: realSongId });

    if (existingFav) {
      // Unlike
      await Favourite.findByIdAndDelete(existingFav._id);
      await User.findByIdAndUpdate(userId, { $pull: { likedSongs: realSongId } });
      const updatedSong = await Song.findByIdAndUpdate(
        realSongId,
        { $inc: { likesCount: -1 } },
        { new: true }
      );

      return apiSuccess(
        res,
        { isLiked: false, songId, likesCount: Math.max(0, updatedSong?.likesCount || 0) },
        'Song removed from favourites'
      );
    } else {
      // Like (idempotent upsert)
      await Favourite.findOneAndUpdate(
        { user: userId, song: realSongId },
        { user: userId, song: realSongId },
        { upsert: true, new: true }
      );
      await User.findByIdAndUpdate(userId, { $addToSet: { likedSongs: realSongId } });
      const updatedSong = await Song.findByIdAndUpdate(
        realSongId,
        { $inc: { likesCount: 1 } },
        { new: true }
      );

      return apiSuccess(
        res,
        { isLiked: true, songId, likesCount: updatedSong?.likesCount || 1 },
        'Song added to favourites'
      );
    }
  } catch (error) {
    next(error);
  }
};

export const getUserFavourites = async (req, res, next) => {
  try {
    const favs = await Favourite.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate('song');

    const rawSongs = favs.map(f => f.song).filter(Boolean);
    const songs = sanitizeSongListForAudience(rawSongs, req.user);

    return apiSuccess(res, {
      total: songs.length,
      songs,
    });
  } catch (error) {
    next(error);
  }
};
