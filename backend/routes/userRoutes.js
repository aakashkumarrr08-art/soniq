import express from 'express';
import { getRecentPlays } from '../controllers/historyController.js';
import { getUserLibrary } from '../controllers/libraryController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/history', protect, getRecentPlays);
router.get('/library', protect, getUserLibrary);

export default router;
