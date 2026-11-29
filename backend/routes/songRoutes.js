import express from 'express';
import {
  getSongs,
  getTrending,
  getNewReleases,
  getGenres,
  getLanguages,
  searchCatalog,
  unifiedSearch,
  verifyTrackStream,
  getDiscovery,
  getSongById,
  playSong,
} from '../controllers/songController.js';
import { optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// Specific routes MUST precede /:id to prevent parameter capture
router.get('/', optionalAuth, getSongs);
router.get('/trending', optionalAuth, getTrending);
router.get('/new-releases', optionalAuth, getNewReleases);
router.get('/genres', getGenres);
router.get('/languages', getLanguages);
router.get('/search', optionalAuth, searchCatalog);
router.get('/unified-search', optionalAuth, unifiedSearch);
router.get('/discovery', optionalAuth, getDiscovery);
router.get('/verify-stream', optionalAuth, verifyTrackStream);
router.get('/:id', optionalAuth, getSongById);
router.post('/:id/play', optionalAuth, playSong);

export default router;
