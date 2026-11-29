import { sanitizeSongForAudience } from "../services/playbackAuthService.js";
import { RecentlyPlayed } from '../models/RecentlyPlayed.js';
import { apiSuccess } from '../utils/formatters.js';

export const getRecentPlays = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 50;
    const history = await RecentlyPlayed.find({ user: req.user._id })
      .sort({ playedAt: -1 })
      .limit(limit)
      .populate('song');

    const plays = history.map(h => ({
      playedAt: h.playedAt,
      song: sanitizeSongForAudience(h.song, req.user),
    })).filter(h => h.song !== null);

    return apiSuccess(res, { plays });
  } catch (error) {
    next(error);
  }
};
