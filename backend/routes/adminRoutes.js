import express from 'express';
import {
  getStats,
  uploadTrack,
  uploadBatchTracks,
  updateTrack,
  deleteTrack,
  getUsers,
  updateUserRole,
  triggerSeed,
  getSyncStatus,
  startSync,
  getSyncLogs,
  getSyncDashboardStats,
  startBulkSync,
  pauseBulkSync,
  resumeBulkSync,
  stopBulkSync,
  retryFailedSync,
  getLicensingTracks,
  getLicensingSummary,
  reviewTrackLicensing,
  getLicensingPolicy,
  updateLicensingPolicy,
  runAILicensingEvaluation,
  getLicensingAuditLogs,
  triggerCommercialTransition,
  getPlaybackModeStatus,
  updatePlaybackMode,
  toggleSongPlayback,
  bulkToggleSongPlayback,
  getSongPlaybackSources,
  updateSongPlaybackSource,
  validateSongSource,
  getHindiDiscoveryStatusController,
  discoverHindiCandidatesController,
  validateHindiCandidatesSampleController,
  importHindiCandidatesBatchController,
} from '../controllers/adminController.js';
import { protect } from '../middleware/auth.js';
import { adminOnly } from '../middleware/admin.js';
import { uploadMedia } from '../middleware/upload.js';

const router = express.Router();

router.use(protect);
router.use(adminOnly);

router.get('/stats', getStats);
router.post(
  '/tracks/upload',
  uploadMedia.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  uploadTrack
);
router.post(
  '/tracks/upload-batch',
  uploadMedia.fields([
    { name: 'audioFiles', maxCount: 20 },
    { name: 'audio', maxCount: 20 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  uploadBatchTracks
);
router.put(
  '/tracks/:id',
  uploadMedia.fields([
    { name: 'coverImage', maxCount: 1 },
  ]),
  updateTrack
);
router.delete('/tracks/:id', deleteTrack);
router.get('/users', getUsers);
router.put('/users/:id/role', updateUserRole);
router.post('/seed', triggerSeed);

// Catalogue Synchronisation Endpoints
router.get('/sync/status', getSyncStatus);
router.get('/sync/dashboard', getSyncDashboardStats);
router.post('/sync/start', startSync);
router.post('/sync/bulk-start', startBulkSync);
router.post('/sync/pause', pauseBulkSync);
router.post('/sync/resume', resumeBulkSync);
router.post('/sync/stop', stopBulkSync);
router.post('/sync/retry-failed', retryFailedSync);
router.get('/sync/logs', getSyncLogs);


// Licensing Review Workflow Endpoints
router.get('/licensing/tracks', getLicensingTracks);
router.get('/licensing/summary', getLicensingSummary);
router.post('/licensing/review/:id', reviewTrackLicensing);
// Stage 4.3 AI Licensing Engine & Policy Routes
router.get('/licensing/policy', getLicensingPolicy);
router.put('/licensing/policy', updateLicensingPolicy);
router.post('/licensing/evaluate', runAILicensingEvaluation);
router.get('/licensing/audit-logs', getLicensingAuditLogs);
router.post('/licensing/commercial-transition', triggerCommercialTransition);

// Dual Playback Mode Management Endpoints
router.get('/playback-mode', getPlaybackModeStatus);
router.put('/playback-mode', updatePlaybackMode);
router.post('/playback-mode', updatePlaybackMode);
router.put('/songs/:id/playback-toggle', toggleSongPlayback);
router.post('/songs/bulk-playback-toggle', bulkToggleSongPlayback);

// Dual Playback Source Management Endpoints
router.get('/songs/playback-sources', getSongPlaybackSources);
router.put('/songs/:id/playback-source', updateSongPlaybackSource);
router.post('/songs/:id/validate-source', validateSongSource);

// Hindi Catalogue Discovery & Expansion Endpoints
router.get('/hindi-discovery/status', getHindiDiscoveryStatusController);
router.post('/hindi-discovery/discover', discoverHindiCandidatesController);
router.post('/hindi-discovery/validate-sample', validateHindiCandidatesSampleController);
router.post('/hindi-discovery/import-batch', importHindiCandidatesBatchController);

export default router;
