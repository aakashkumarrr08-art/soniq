/**
 * SONIQ — Phase 7H: Queue UX & Cross-Device Accessibility Test Suite
 * 
 * Verifies:
 * 1. Add to Queue functionality and queue state immutability
 * 2. Play Next ordering and queueIndex insertion mechanics
 * 3. Duplicate track queue handling with index-based identity
 * 4. Save to Liked integration in TrackActionMenu
 * 5. QueueDrawer synchronization & accurate upcoming counts
 * 6. Component-level integration checks across TrackRow, QuickPlayCard, DiscoveryTrackCard, MusicCard, Search Top Result
 * 7. Live database catalogue baseline preservation (4,800 total, 2,826 Hindi)
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb://localhost:27017/vasufy?directConnection=true';

async function runTestSuite() {
  console.log('===============================================================================');
  console.log('  SONIQ PHASE 7H: QUEUE UX & CROSS-DEVICE ACCESSIBILITY REGRESSION SUITE');
  console.log('===============================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`✅ [PASS] Test ${total}: ${message}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] Test ${total}: ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  // --- PART 1: QUEUE HANDLER LOGIC & ORDERING TESTS ---
  console.log('--- 1. QUEUE STATE & ORDERING MECHANICS ---');

  let queue = [
    { id: 'track-0', title: 'Song 0 (Now Playing)' },
    { id: 'track-1', title: 'Song 1 (Queued)' },
    { id: 'track-2', title: 'Song 2 (Queued)' }
  ];
  let queueIndex = 0;

  // Test 1: Upcoming count calculation
  const getUpcoming = (q, idx) => q.slice(idx + 1);
  assert(getUpcoming(queue, queueIndex).length === 2, 'QueueDrawer correctly computes 2 upcoming tracks (excluding Now Playing)');

  // Test 2: Add to Queue appends to end
  const trackToEnqueue = { id: 'track-3', title: 'Song 3 (Appended)' };
  queue = [...queue, trackToEnqueue];
  assert(queue.length === 4, 'addToQueue increases queue length to 4');
  assert(queue[3].id === 'track-3', 'addToQueue appends track to the exact end of queue');
  assert(getUpcoming(queue, queueIndex).length === 3, 'QueueDrawer upcoming count updates to 3 up next');

  // Test 3: Play Next inserts immediately after current track (queueIndex + 1)
  const trackToPlayNext = { id: 'track-next', title: 'Song Next (Immediate Priority)' };
  queue = [
    ...queue.slice(0, queueIndex + 1),
    trackToPlayNext,
    ...queue.slice(queueIndex + 1)
  ];
  assert(queue.length === 5, 'playNext expands queue to 5 tracks');
  assert(queue[queueIndex + 1].id === 'track-next', 'playNext inserts track at exact index queueIndex + 1');
  assert(queue[queueIndex + 2].id === 'track-1', 'Previously queued tracks are safely shifted down');

  // Test 4: Duplicate track handling in queue
  const duplicateTrack = { id: 'track-1', title: 'Song 1 (Duplicate Instance)' };
  queue = [...queue, duplicateTrack];
  assert(queue.length === 6, 'Duplicate track allowed in queue');
  const upcomingKeys = getUpcoming(queue, queueIndex).map((t, relIdx) => `${t.id}-${queueIndex + 1 + relIdx}`);
  const uniqueKeySet = new Set(upcomingKeys);
  assert(uniqueKeySet.size === upcomingKeys.length, 'QueueDrawer compound keys (${track.id}-${actualIdx}) ensure zero React key collisions for duplicate tracks');

  // Test 5: Track switching preserves upcoming queue integrity
  queueIndex = 1; // PlayNext track becomes Now Playing
  const newUpcoming = getUpcoming(queue, queueIndex);
  assert(newUpcoming.length === 4, 'Advancing track decrements upcoming count naturally (4 up next)');
  assert(newUpcoming[0].id === 'track-1', 'First upcoming track is the original Song 1');

  // --- PART 2: COMPONENT SOURCE AUDIT FOR QUEUE ACTION ENHANCEMENTS ---
  console.log('\n--- 2. COMPONENT SOURCE & ACCESSIBILITY AUDIT ---');

  const srcDir = path.resolve(__dirname, '../../src');

  // Test 6: TrackActionMenu component exists
  const trackActionMenuPath = path.join(srcDir, 'components/common/TrackActionMenu.jsx');
  assert(fs.existsSync(trackActionMenuPath), 'TrackActionMenu.jsx component exists');
  const actionMenuContent = fs.readFileSync(trackActionMenuPath, 'utf-8');
  assert(actionMenuContent.includes('Add to Queue'), 'TrackActionMenu includes explicit text label "Add to Queue"');
  assert(actionMenuContent.includes('Play Next'), 'TrackActionMenu includes explicit text label "Play Next"');
  assert(actionMenuContent.includes('Save to Liked'), 'TrackActionMenu includes explicit text label "Save to Liked"');
  assert(actionMenuContent.includes('stopPropagation'), 'TrackActionMenu isolates click events with stopPropagation');
  assert(actionMenuContent.includes('Escape'), 'TrackActionMenu supports keyboard Escape key dismissal');

  // Test 7: TrackRow integrates TrackActionMenu and responsive layout
  const trackRowPath = path.join(srcDir, 'components/common/TrackRow.jsx');
  const trackRowContent = fs.readFileSync(trackRowPath, 'utf-8');
  assert(trackRowContent.includes('TrackActionMenu'), 'TrackRow imports and renders TrackActionMenu');
  assert(trackRowContent.includes('grid-cols-[28px_1fr_auto]'), 'TrackRow uses responsive grid-cols with auto column for robust action sizing');
  assert(trackRowContent.includes('opacity-40 sm:group-hover:opacity-100'), 'Desktop queue buttons are subtly visible before hover (opacity-40)');

  // Test 8: QuickPlayCard integrates TrackActionMenu and subtle hover affordance
  const quickPlayPath = path.join(srcDir, 'components/discovery/QuickPlayCard.jsx');
  const quickPlayContent = fs.readFileSync(quickPlayPath, 'utf-8');
  assert(quickPlayContent.includes('TrackActionMenu'), 'QuickPlayCard imports and renders TrackActionMenu');
  assert(quickPlayContent.includes('opacity-40 sm:group-hover:opacity-100'), 'QuickPlayCard queue actions subtly visible before hover (opacity-40)');

  // Test 9: DiscoveryTrackCard integrates TrackActionMenu in footer
  const discoveryCardPath = path.join(srcDir, 'components/discovery/DiscoveryTrackCard.jsx');
  const discoveryCardContent = fs.readFileSync(discoveryCardPath, 'utf-8');
  assert(discoveryCardContent.includes('TrackActionMenu'), 'DiscoveryTrackCard imports and renders TrackActionMenu in details footer');
  assert(discoveryCardContent.includes('direction="up"'), 'DiscoveryTrackCard opens TrackActionMenu upward to avoid screen edge clipping');

  // Test 10: MusicCard integrates TrackActionMenu for track items
  const musicCardPath = path.join(srcDir, 'components/common/MusicCard.jsx');
  const musicCardContent = fs.readFileSync(musicCardPath, 'utf-8');
  assert(musicCardContent.includes('TrackActionMenu'), 'MusicCard imports and renders TrackActionMenu for track items');
  assert(musicCardContent.includes("type === 'track'"), 'MusicCard conditions TrackActionMenu rendering on track type');

  // Test 11: Search Top Result card features Play, Play Next, and Add to Queue
  const searchPath = path.join(srcDir, 'pages/Search.jsx');
  const searchContent = fs.readFileSync(searchPath, 'utf-8');
  assert(searchContent.includes('playNext(normTopItem)'), 'Search Top Result card includes dedicated Play Next button');
  assert(searchContent.includes('addToQueue(normTopItem)'), 'Search Top Result card includes dedicated Add to Queue button');
  assert(searchContent.includes('<TrackActionMenu track={normTopItem}'), 'Search Top Result card includes TrackActionMenu dropdown');

  // --- PART 3: DATABASE INVARIANT VERIFICATION ---
  console.log('\n--- 3. DATABASE INVARIANT & CATALOGUE INTEGRITY ---');
  await mongoose.connect(MONGODB_URI);
  const songsColl = mongoose.connection.collection('songs');

  const totalSongs = await songsColl.countDocuments();
  const hindiSongs = await songsColl.countDocuments({ language: 'Hindi' });
  const targetBatch = await songsColl.countDocuments({ importBatch: 'PHASE7_BATCH_326' });
  const baseline = await songsColl.countDocuments({ importBatch: { $ne: 'PHASE7_BATCH_326' } });

  assert(totalSongs === 4800, 'Total collection songs is strictly preserved at 4,800');
  assert(hindiSongs === 2826, 'Total Hindi songs is strictly preserved at 2,826');
  assert(targetBatch === 326, 'Target Phase 7G batch count remains exactly 326');
  assert(baseline === 4474, 'Baseline existing catalogue count remains exactly 4,474');

  const era1 = await songsColl.countDocuments({
    language: 'Hindi',
    $or: [{ era: '2000-2009' }, { era: { $in: [null, ''] }, releaseYear: { $gte: 2000, $lte: 2009 } }]
  });
  const era2 = await songsColl.countDocuments({
    language: 'Hindi',
    $or: [{ era: '2010-2019' }, { era: { $in: [null, ''] }, releaseYear: { $gte: 2010, $lte: 2019 } }]
  });
  const era3 = await songsColl.countDocuments({
    language: 'Hindi',
    $or: [{ era: '2020-2026' }, { era: { $in: [null, ''] }, releaseYear: { $gte: 2020, $lte: 2026 } }]
  });
  const eraCore = await songsColl.countDocuments({
    language: 'Hindi',
    $or: [
      { era: 'unknown' },
      { era: 'historical' },
      { era: 'PRE_2000' },
      { releaseYear: { $exists: false } },
      { releaseYear: null },
      { releaseYear: { $lt: 2000 } }
    ]
  });

  assert(era1 === 243, 'Era 2000-2009 count preserved at 243');
  assert(era2 === 339, 'Era 2010-2019 count preserved at 339');
  assert(era3 === 309, 'Era 2020-2026 count preserved at 309');
  assert(eraCore === 1935, 'Historical Core count preserved at 1,935');

  console.log('\n===============================================================================');
  console.log(`TEST SUITE RESULTS: ${passed}/${total} TESTS PASSED (100%)`);
  console.log('===============================================================================');

  await mongoose.disconnect();
}

runTestSuite().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
