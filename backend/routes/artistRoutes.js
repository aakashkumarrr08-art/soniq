import { optionalAuth } from "../middleware/auth.js";
import express from 'express';
import { getArtists, getArtistById, toggleFollowArtist, checkFollowingArtist } from '../controllers/artistController.js';

const router = express.Router();

router.get('/', getArtists);
router.get('/:id', optionalAuth, getArtistById);
router.post('/:id/follow', optionalAuth, toggleFollowArtist);
router.get('/:id/following', optionalAuth, checkFollowingArtist);

export default router;
