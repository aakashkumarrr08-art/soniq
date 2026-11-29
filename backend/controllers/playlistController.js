import { sanitizeSongListForAudience } from "../services/playbackAuthService.js";
import { Playlist } from '../models/Playlist.js';
import { Song } from '../models/Song.js';
import { User } from '../models/User.js';
import { apiSuccess, apiError } from '../utils/formatters.js';

// @desc    Get playlists (curated public + user's own if logged in)
// @route   GET /api/playlists
// @access  Public / Optional Auth
export const getPlaylists = async (req, res, next) => {
  try {
    const query = { isPublic: true };
    if (req.user) {
      // Include user's private playlists as well
      delete query.isPublic;
      query.$or = [{ isPublic: true }, { creator: req.user._id }];
    }

    const playlists = await Playlist.find(query).sort({ createdAt: -1 });
    return apiSuccess(res, { playlists });
  } catch (error) {
    next(error);
  }
};

// @desc    Get playlist by ID with songs
// @route   GET /api/playlists/:id
// @access  Public
export const getPlaylistById = async (req, res, next) => {
  try {
    const playlist = await Playlist.findById(req.params.id)
      .populate('songs')
      .populate('creator', 'username avatar');

    if (!playlist) {
      return apiError(res, 'Playlist not found', 404, 'PLAYLIST_NOT_FOUND');
    }

    const playlistObj = playlist.toObject ? playlist.toObject() : { ...playlist };
    if (Array.isArray(playlistObj.songs)) {
      playlistObj.songs = sanitizeSongListForAudience(playlistObj.songs, req.user);
    }
    return apiSuccess(res, { playlist: playlistObj });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new custom playlist
// @route   POST /api/playlists
// @access  Private
export const createPlaylist = async (req, res, next) => {
  try {
    const { title, description, coverImage, isPublic } = req.body;

    if (!title || !title.trim()) {
      return apiError(res, 'Playlist title is required', 400, 'TITLE_REQUIRED');
    }

    const playlist = await Playlist.create({
      title: title.trim(),
      description: description || 'Curated on VASUFY',
      creator: req.user._id,
      creatorName: req.user.username,
      coverImage: coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=400&q=80',
      isPublic: isPublic !== undefined ? isPublic : true,
      songs: [],
    });

    // Add to user's playlists array
    await User.findByIdAndUpdate(req.user._id, {
      $push: { playlists: playlist._id },
    });

    return apiSuccess(res, { playlist }, 'Playlist created successfully', 201);
  } catch (error) {
    next(error);
  }
};

// @desc    Update playlist
// @route   PUT /api/playlists/:id
// @access  Private
export const updatePlaylist = async (req, res, next) => {
  try {
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) {
      return apiError(res, 'Playlist not found', 404, 'PLAYLIST_NOT_FOUND');
    }

    // Check ownership or admin
    if (playlist.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return apiError(res, 'You are not authorized to edit this playlist', 403, 'FORBIDDEN');
    }

    const { title, description, coverImage, isPublic } = req.body;
    if (title) playlist.title = title.trim();
    if (description !== undefined) playlist.description = description;
    if (coverImage) playlist.coverImage = coverImage;
    if (isPublic !== undefined) playlist.isPublic = isPublic;

    const updated = await playlist.save();
    return apiSuccess(res, { playlist: updated }, 'Playlist updated successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    Delete playlist
// @route   DELETE /api/playlists/:id
// @access  Private
export const deletePlaylist = async (req, res, next) => {
  try {
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) {
      return apiError(res, 'Playlist not found', 404, 'PLAYLIST_NOT_FOUND');
    }

    if (playlist.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return apiError(res, 'You are not authorized to delete this playlist', 403, 'FORBIDDEN');
    }

    await Playlist.findByIdAndDelete(req.params.id);
    await User.findByIdAndUpdate(playlist.creator, {
      $pull: { playlists: playlist._id },
    });

    return apiSuccess(res, { id: req.params.id }, 'Playlist deleted successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    Add song to playlist
// @route   POST /api/playlists/:id/songs
// @access  Private
export const addSongToPlaylist = async (req, res, next) => {
  try {
    const { songId } = req.body;
    if (!songId) {
      return apiError(res, 'songId is required', 400, 'SONG_ID_REQUIRED');
    }

    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) {
      return apiError(res, 'Playlist not found', 404, 'PLAYLIST_NOT_FOUND');
    }

    if (playlist.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return apiError(res, 'You are not authorized to modify this playlist', 403, 'FORBIDDEN');
    }

    const song = await Song.findById(songId);
    if (!song) {
      return apiError(res, 'Song not found', 404, 'SONG_NOT_FOUND');
    }

    // Atomic addition if not already present
    const updated = await Playlist.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { songs: song._id } },
      { new: true }
    ).populate('songs');

    return apiSuccess(res, { playlist: updated }, 'Song added to playlist');
  } catch (error) {
    next(error);
  }
};

// @desc    Remove song from playlist
// @route   DELETE /api/playlists/:id/songs/:songId
// @access  Private
export const removeSongFromPlaylist = async (req, res, next) => {
  try {
    const { id, songId } = req.params;

    const playlist = await Playlist.findById(id);
    if (!playlist) {
      return apiError(res, 'Playlist not found', 404, 'PLAYLIST_NOT_FOUND');
    }

    if (playlist.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return apiError(res, 'You are not authorized to modify this playlist', 403, 'FORBIDDEN');
    }

    const updated = await Playlist.findByIdAndUpdate(
      id,
      { $pull: { songs: songId } },
      { new: true }
    ).populate('songs');

    return apiSuccess(res, { playlist: updated }, 'Song removed from playlist');
  } catch (error) {
    next(error);
  }
};
