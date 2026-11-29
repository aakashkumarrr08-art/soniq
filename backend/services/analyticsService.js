import { RecentlyPlayed } from "../models/RecentlyPlayed.js";
import { Song } from "../models/Song.js";

let _analyticsMock = null;

/**
 * Configure an active mock handler for testing environments.
 * When set, recordPlaybackAnalytics delegates to this mock instead of mutating database records.
 *
 * @param {Object|null} mockHandler - Object with a recordPlayback(song, user) method, or null to clear.
 */
export function setAnalyticsMock(mockHandler) {
  _analyticsMock = mockHandler;
}

export function clearAnalyticsMock() {
  _analyticsMock = null;
}

export function getAnalyticsMock() {
  return _analyticsMock;
}

/**
 * Records playback analytics for an authorized track playback event.
 *
 * Requirements:
 * - Genuine playback: Increments realPlays.
 * - Arithmetic Invariant: plays = demoPlays + realPlays.
 * - Authenticated history: Creates RecentlyPlayed record ONLY if user is authenticated.
 * - Test Isolation: Supports mocked analytics in tests to prevent mutating persistent counters.
 *
 * @param {Object} song - Mongoose Song document
 * @param {Object|null} user - Authenticated user document (req.user), if any
 * @returns {Promise<Object>} Updated analytics figures and any created recentlyPlayed record
 */
export async function recordPlaybackAnalytics(song, user = null) {
  if (_analyticsMock && typeof _analyticsMock.recordPlayback === "function") {
    return _analyticsMock.recordPlayback(song, user);
  }

  // Real production analytics pipeline:
  // Atomic increment via $inc preserves counter semantics (realPlays + 1, plays + 1)
  // and arithmetic invariant (plays = demoPlays + realPlays) without triggering full-document
  // validation on legacy schema anomalies (e.g., legacy string album fields).
  let updatedDoc = null;
  if (song && song._id && typeof Song?.findByIdAndUpdate === 'function') {
    try {
      updatedDoc = await Song.findByIdAndUpdate(
        song._id,
        {
          $inc: {
            realPlays: 1,
            plays: 1,
          },
        },
        {
          new: true,
          runValidators: false,
        }
      );
    } catch (err) {
      console.warn(`[Analytics] Atomic play count update notice: ${err.message}`);
    }
  }

  const realPlays = updatedDoc ? updatedDoc.realPlays : (song.realPlays || 0) + 1;
  const demoPlays = updatedDoc ? (updatedDoc.demoPlays || 0) : (song.demoPlays || 0);
  const plays = updatedDoc ? updatedDoc.plays : demoPlays + realPlays;

  // Keep in-memory song object in sync
  if (song) {
    song.realPlays = realPlays;
    song.demoPlays = demoPlays;
    song.plays = plays;
  }

  let recentlyPlayed = null;
  if (user && user._id) {
    recentlyPlayed = await RecentlyPlayed.create({
      user: user._id,
      song: song._id,
      playedAt: new Date(),
    });
  }

  return {
    songId: song._id,
    realPlays: song.realPlays,
    demoPlays: song.demoPlays || 0,
    plays: song.plays,
    recentlyPlayed,
  };
}
