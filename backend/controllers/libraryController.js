import { Playlist } from '../models/Playlist.js';
import { Favourite } from '../models/Favourite.js';
import { Artist } from '../models/Artist.js';
import { apiSuccess } from '../utils/formatters.js';

export const getUserLibrary = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [playlists, likedCount, sampleArtists] = await Promise.all([
      Playlist.find({ creator: userId }).sort({ updatedAt: -1 }),
      Favourite.countDocuments({ user: userId }),
      Artist.find().limit(5), // Top featured artists in user library view
    ]);

    return apiSuccess(res, {
      playlists,
      likedSongsCount: likedCount,
      artists: sampleArtists,
    });
  } catch (error) {
    next(error);
  }
};
