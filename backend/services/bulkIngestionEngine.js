import { Song } from '../models/Song.js';
import { SyncLog } from '../models/SyncLog.js';
import { getAdapter } from './adapters/index.js';
import { ingestSingleTrack } from './ingestionService.js';
import { invalidateDiscoveryCache } from '../controllers/songController.js';

// Configuration presets for rich multi-genre multi-language discovery
const JAMENDO_GENRES = [
  'pop', 'rock', 'electronic', 'hiphop', 'jazz', 'classical',
  'chillout', 'ambient', 'soundtrack', 'acoustic', 'indie',
  'folk', 'metal', 'reggae', 'blues', 'rnb', 'dance', 'lounge'
];

const AUDIUS_GENRES = [
  'Electronic', 'Hip-Hop/Rap', 'Pop', 'R&B/Soul', 'Alternative',
  'Rock', 'Ambient', 'Dance', 'Trap', 'House', 'Techno',
  'Lo-Fi', 'Acoustic', 'Classical', 'Jazz'
];

const ARCHIVE_GENRES = [
  'audio_music', 'netlabels', '78rpm', 'etree',
  'jazz', 'classical', 'folk', 'blues', 'acoustic',
  'rock', 'electronic', 'instrumental', 'soundtrack'
];

// In-memory runtime state for coordinator
let activeState = {
  isRunning: false,
  isPaused: false,
  shouldStop: false,
  targetCount: 2000,
  initialCount: 0,
  currentCount: 0,
  insertedCount: 0,
  duplicateCount: 0,
  failedCount: 0,
  currentProvider: null,
  currentCategory: null,
  startedAt: null,
  completedAt: null,
  providerStats: {
    jamendo: { discovered: 0, inserted: 0, duplicates: 0, failed: 0 },
    audius: { discovered: 0, inserted: 0, duplicates: 0, failed: 0 },
    archive_org: { discovered: 0, inserted: 0, duplicates: 0, failed: 0 },
    youtube: { discovered: 0, inserted: 0, duplicates: 0, failed: 0 },
  },
  errors: [],
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Retrieves the current ingestion progress and statistics.
 */
export async function getBulkIngestionStatus() {
  const currentTotal = await Song.countDocuments();
  activeState.currentCount = currentTotal;

  const progress = activeState.targetCount > 0
    ? Math.min(100, Math.round((currentTotal / activeState.targetCount) * 100))
    : 100;

  return {
    ...activeState,
    progress,
    remainingToTarget: Math.max(0, activeState.targetCount - currentTotal),
  };
}

/**
 * Requests the active ingestion process to pause.
 */
export function pauseBulkIngestion() {
  if (activeState.isRunning) {
    activeState.isPaused = true;
    return { success: true, message: 'Ingestion engine pause requested.' };
  }
  return { success: false, message: 'Ingestion engine is not currently running.' };
}

/**
 * Resumes a paused ingestion process.
 */
export function resumeBulkIngestion() {
  if (activeState.isRunning && activeState.isPaused) {
    activeState.isPaused = false;
    return { success: true, message: 'Ingestion engine resumed.' };
  }
  return { success: false, message: 'Ingestion engine is not paused.' };
}

/**
 * Requests the active ingestion process to terminate gracefully.
 */
export function stopBulkIngestion() {
  if (activeState.isRunning) {
    activeState.shouldStop = true;
    activeState.isPaused = false;
    return { success: true, message: 'Ingestion engine stop requested.' };
  }
  return { success: false, message: 'Ingestion engine is not running.' };
}

/**
 * Executes a controlled bulk ingestion across multiple official music providers
 * until the database song count reaches targetCount (default 2,000, minimum 1,000).
 * 
 * @param {Object} options
 * @param {number} [options.targetCount=2000]
 * @param {string[]} [options.providers=['jamendo', 'audius', 'archive_org', 'youtube']]
 * @param {number} [options.batchSize=25]
 * @param {function} [options.onProgress]
 */
export async function startBulkIngestion({
  targetCount = 2000,
  providers = ['jamendo', 'audius', 'archive_org', 'youtube'],
  batchSize = 25,
  onProgress = null,
} = {}) {
  if (activeState.isRunning) {
    return {
      success: false,
      message: 'Bulk ingestion engine is already actively running.',
      status: await getBulkIngestionStatus(),
    };
  }

  const initialCount = await Song.countDocuments();
  const effectiveTarget = Math.max(1000, parseInt(targetCount, 10) || 2000);

  activeState = {
    isRunning: true,
    isPaused: false,
    shouldStop: false,
    targetCount: effectiveTarget,
    initialCount,
    currentCount: initialCount,
    insertedCount: 0,
    duplicateCount: 0,
    failedCount: 0,
    currentProvider: null,
    currentCategory: null,
    startedAt: new Date(),
    completedAt: null,
    providerStats: {
      jamendo: { discovered: 0, inserted: 0, duplicates: 0, failed: 0 },
      audius: { discovered: 0, inserted: 0, duplicates: 0, failed: 0 },
      archive_org: { discovered: 0, inserted: 0, duplicates: 0, failed: 0 },
      youtube: { discovered: 0, inserted: 0, duplicates: 0, failed: 0 },
    },
    errors: [],
  };

  const syncLog = await SyncLog.create({
    provider: 'bulk_ingest',
    status: 'partial',
    requestedLimit: effectiveTarget - initialCount,
    startedAt: activeState.startedAt,
    targetGenre: 'multi',
    targetLanguage: 'all',
  });

  // Run asynchronously without blocking caller
  (async () => {
    try {
      console.log(`[BulkIngestionEngine] Started ingestion. Current: ${initialCount}, Target: ${effectiveTarget}`);

      let currentTotal = initialCount;

      // Stage 1: Official YouTube Canonical Releases (Bollywood, Pop, Global)
      if (providers.includes('youtube') && currentTotal < effectiveTarget && !activeState.shouldStop) {
        activeState.currentProvider = 'youtube';
        activeState.currentCategory = 'canonical_official';
        try {
          const ytAdapter = getAdapter('youtube');
          const ytTracks = await ytAdapter.searchTracks({ limit: 100 });
          for (const item of ytTracks.items || []) {
            if (activeState.shouldStop) break;
            while (activeState.isPaused) await delay(500);

            const norm = ytAdapter.normalizeMetadata(item);
            activeState.providerStats.youtube.discovered++;

            const res = await ingestSingleTrack(norm);
            if (res.success) {
              activeState.insertedCount++;
              activeState.providerStats.youtube.inserted++;
              currentTotal++;
            } else if (res.duplicate) {
              activeState.duplicateCount++;
              activeState.providerStats.youtube.duplicates++;
            } else {
              activeState.failedCount++;
              activeState.providerStats.youtube.failed++;
            }
          }
        } catch (ytErr) {
          console.warn(`[BulkIngestionEngine] YouTube ingestion notice: ${ytErr.message}`);
          activeState.errors.push({ provider: 'youtube', error: ytErr.message });
        }
      }

      // Stage 2: Main Ingestion Loop across Jamendo, Audius, and Archive.org
      const providerList = providers.filter((p) => p !== 'youtube');
      let round = 0;
      const MAX_ROUNDS = 50;

      while (currentTotal < effectiveTarget && !activeState.shouldStop && round < MAX_ROUNDS) {
        round++;
        let roundMadeProgress = false;

        for (const prov of providerList) {
          if (currentTotal >= effectiveTarget || activeState.shouldStop) break;
          while (activeState.isPaused) await delay(500);

          activeState.currentProvider = prov;
          const adapter = getAdapter(prov);

          let categories = [];
          if (prov === 'jamendo') categories = JAMENDO_GENRES;
          else if (prov === 'audius') categories = AUDIUS_GENRES;
          else if (prov === 'archive_org') categories = ARCHIVE_GENRES;

          for (const cat of categories) {
            if (currentTotal >= effectiveTarget || activeState.shouldStop) break;
            while (activeState.isPaused) await delay(500);

            activeState.currentCategory = cat;

            try {
              let searchResult = null;
              if (prov === 'jamendo') {
                const offset = (round - 1) * batchSize;
                searchResult = await adapter.searchTracks({ genre: cat, limit: batchSize, offset });
              } else if (prov === 'audius') {
                const page = round;
                searchResult = await adapter.searchTracks({ genre: cat, limit: batchSize, page });
              } else if (prov === 'archive_org') {
                const page = round;
                searchResult = await adapter.searchTracks({ genre: cat, limit: Math.min(batchSize, 25), page });
              }

              const items = searchResult?.items || [];
              if (items.length > 0) {
                roundMadeProgress = true;
              }

              for (const item of items) {
                if (currentTotal >= effectiveTarget || activeState.shouldStop) break;
                while (activeState.isPaused) await delay(500);

                try {
                  const normalized = adapter.normalizeMetadata(item, { requestedGenre: cat });
                  if (!activeState.providerStats[prov]) {
                    activeState.providerStats[prov] = { discovered: 0, inserted: 0, duplicates: 0, failed: 0 };
                  }
                  activeState.providerStats[prov].discovered++;

                  const ingestRes = await ingestSingleTrack(normalized);
                  if (ingestRes.success) {
                    activeState.insertedCount++;
                    activeState.providerStats[prov].inserted++;
                    currentTotal++;
                  } else if (ingestRes.duplicate) {
                    activeState.duplicateCount++;
                    activeState.providerStats[prov].duplicates++;
                  } else {
                    activeState.failedCount++;
                    activeState.providerStats[prov].failed++;
                  }
                } catch (itemErr) {
                  activeState.failedCount++;
                  if (activeState.providerStats[prov]) {
                    activeState.providerStats[prov].failed++;
                  }
                }
              }

              // Update progress and rate-limit delay
              activeState.currentCount = currentTotal;
              if (onProgress && typeof onProgress === 'function') {
                onProgress(await getBulkIngestionStatus());
              }

              // Invalidate discovery cache every 50 songs
              if (activeState.insertedCount > 0 && activeState.insertedCount % 50 === 0) {
                invalidateDiscoveryCache();
              }

              // Respectful rate limit delay between API queries (300ms)
              await delay(300);
            } catch (queryErr) {
              console.warn(`[BulkIngestionEngine] Error fetching ${prov} (${cat}): ${queryErr.message}`);
              activeState.errors.push({ provider: prov, category: cat, error: queryErr.message });
              await delay(1000); // Backoff on error
            }
          }
        }

        // If an entire round across all providers yielded 0 tracks, avoid infinite loop
        if (!roundMadeProgress) {
          console.log('[BulkIngestionEngine] No new tracks discovered across providers in this round. Breaking.');
          break;
        }
      }

      // Finalize
      activeState.completedAt = new Date();
      activeState.isRunning = false;
      activeState.currentCount = await Song.countDocuments();
      invalidateDiscoveryCache();

      const finalStatus = activeState.currentCount >= effectiveTarget ? 'success' : 'partial';

      await SyncLog.findByIdAndUpdate(syncLog._id, {
        status: finalStatus,
        fetchedCount: Object.values(activeState.providerStats).reduce((acc, p) => acc + (p.discovered || 0), 0),
        importedCount: activeState.insertedCount,
        duplicateCount: activeState.duplicateCount,
        failedCount: activeState.failedCount,
        durationMs: activeState.completedAt.getTime() - activeState.startedAt.getTime(),
        completedAt: activeState.completedAt,
      });

      console.log(`[BulkIngestionEngine] Completed. Total songs in DB: ${activeState.currentCount}. Inserted: ${activeState.insertedCount}, Duplicates: ${activeState.duplicateCount}`);
    } catch (fatalErr) {
      console.error('[BulkIngestionEngine] Fatal ingestion error:', fatalErr);
      activeState.isRunning = false;
      activeState.completedAt = new Date();
      await SyncLog.findByIdAndUpdate(syncLog._id, {
        status: 'failed',
        error: fatalErr.message,
        completedAt: activeState.completedAt,
      });
    }
  })();

  return {
    success: true,
    message: `Bulk ingestion started. Target: ${effectiveTarget} songs.`,
    status: await getBulkIngestionStatus(),
  };
}
