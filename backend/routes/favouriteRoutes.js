import express from 'express';
import { toggleFavourite, getUserFavourites } from '../controllers/favouriteController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/:songId', protect, toggleFavourite);
router.get('/', protect, getUserFavourites);

export default router;
