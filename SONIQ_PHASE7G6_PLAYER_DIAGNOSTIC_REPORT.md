# SONIQ — Phase 7G.6: Player, Queue & Search Playback Deep Diagnostic Report

**Execution Timestamp:** 2026-11-29T14:11:00+05:30  
**Phase Objective:** Perform a strictly READ-ONLY deep diagnostic audit of track metadata, broken artwork sources, 0:00 duration anomalies, the Search-to-Player queue replacement flow, YouTube event delegation, and shuffle history.  
**Audit Mode:** STRICTLY READ-ONLY (Zero code, database, policy, or catalogue mutations performed).  
**Target Application:** `http://127.0.0.1:5001` (Backend) / `http://localhost:5173` (Frontend)  
**Deliverable File:** `SONIQ_PHASE7G6_PLAYER_DIAGNOSTIC_REPORT.md`

---

## 1. Executive Summary & Defect Classification Matrix

| Observed Issue in Screenshots | Classification | Root Cause Summary | Primary Files & Line Numbers |
| :--- | :---: | :--- | :--- |
| **1. Main Hoon Na & Tu Jahaan show broken artwork in Queue Drawer** | **CONFIRMED DEFECT** | **Dual Root Cause:**<br>1. In MongoDB, all 326 Phase 7G tracks (`PHASE7_BATCH_326`) were imported with `coverImage: undefined`.<br>2. [QueueDrawer.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/QueueDrawer.jsx#L55-L96) has **zero fallback logic** for missing `coverImage` (renders `<img src={undefined} />`), unlike `DiscoveryTrackCard` or `PlayerBar` which derive YouTube thumbnails. | `backend/scripts/executePhase7GImport.cjs` (L141–180)<br>`src/components/player/QueueDrawer.jsx` (L55, L96, L158) |
| **2. Main Hoon Na & Tu Jahaan show duration 0:00 in Queue Drawer** | **CONFIRMED DEFECT** | **Dual Root Cause:**<br>1. In MongoDB, all 326 Phase 7G tracks have `duration: 0` and default `durationFormatted: "0:00"`.<br>2. `QueueDrawer.jsx` displays static `track.durationFormatted` (`"0:00"`) without checking live duration or formatting `duration` from PlayerContext. | `backend/models/Song.js` (L38–46)<br>`backend/scripts/executePhase7GImport.cjs` (L153)<br>`src/components/player/QueueDrawer.jsx` (L68, L119) |
| **3. Bottom player shows 0:14 while queue shows 0:00** | **CONFIRMED BEHAVIOR** | **Expected Architectural Asymmetry:** The bottom player ([PlayerBar.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/PlayerBar.jsx)) renders live polled playback elapsed time (`currentTime = 0:14` polled every 400ms from the live YouTube IFrame player), whereas `QueueDrawer.jsx` renders static catalogue track metadata (`durationFormatted: "0:00"`). | `src/components/player/PlayerBar.jsx` (L66, L236)<br>`src/components/player/YouTubePlayer.jsx` (L94–104) |
| **4. Playing Main Hoon Na from Search shows Tu Jahaan as upcoming** | **CONFIRMED BEHAVIOR (By Design)** | In [Search.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/pages/Search.jsx#L400), clicking a track row executes `playTrack(track, playlistContext)` where `playlistContext` is `searchResults.songs`. In the search results for Sonu Nigam, `Main Hoon Na` is immediately followed by `Tu Jahaan`. Passing `searchResults.songs` intentionally loads the entire search results list as the active queue context. | `src/pages/Search.jsx` (L400)<br>`src/components/common/TrackRow.jsx` (L32)<br>`src/context/PlayerContext.jsx` (L441–448) |
| **5. Playing Main Hoon Na replaces previous queue (Hardum Humdum lost)** | **CONFIRMED BEHAVIOR (UX Ambiguity)** | When a user clicks a song row directly (rather than clicking the hover button "Add to Queue" or "Play Next"), `playTrack(track, newQueue)` replaces the existing playback queue with the new playlist/search context. | `src/context/PlayerContext.jsx` (L441–448)<br>`src/pages/Search.jsx` (L400) |

---

## 2. Investigation 1 — Track Metadata, Duration & Broken Artwork

### 2.1 Database Invariant Inspection
A database query was executed against `vasufy.songs`:
```javascript
Total songs in catalogue: 4,800
Baseline songs: 4,474
Phase 7G imported songs: 326
Phase 7G songs with duration === 0: 326 (100.0%)
Phase 7G songs missing coverImage: 326 (100.0%)
Baseline songs missing coverImage: 0 (0.0%)
```

#### Exact Producing Boundary:
In [backend/scripts/executePhase7GImport.cjs](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/backend/scripts/executePhase7GImport.cjs#L141-L180):
```javascript
const doc = {
  title,
  artist: primaryArtist,
  ...
  duration: 0, // <--- Hardcoded to 0 during batch insertion!
  // coverImage was completely omitted!
  // durationFormatted was completely omitted (Mongoose defaulted to "0:00")!
  playbackSources: {
    youtube: {
      enabled: true,
      videoId: youtubeVideoId,
      channel: officialChannel,
      playbackMode: 'iframe_player',
      status: 'available'
    }
  }
};
```

### 2.2 Broken Artwork Ingestion vs Consumer Handling
1. **Producer Side:** All 326 Phase 7G documents possess a valid `youtubeVideoId` and `playbackSources.youtube.videoId`, but neither `coverImage` nor `imageUrl` was populated at insert time.
2. **Consumer Side Comparison:**
   - In [DiscoveryTrackCard.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/discovery/DiscoveryTrackCard.jsx#L36-L39):
     ```javascript
     const coverUrl = track.coverImage || track.image || (
       track.youtubeVideoId ? `https://i.ytimg.com/vi/${track.youtubeVideoId}/hqdefault.jpg` :
       'https://images.unsplash.com/...'
     );
     ```
     *Result:* Discovery cards successfully display YouTube thumbnails even if `coverImage` is unpopulated in MongoDB.
   - In [TrackRow.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/common/TrackRow.jsx#L70):
     ```javascript
     src={track.coverImage || 'https://images.unsplash.com/...'}
     ```
     *Result:* Falls back to Unsplash.
   - In [QueueDrawer.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/QueueDrawer.jsx#L55):
     ```javascript
     <img src={currentTrack.coverImage} alt={currentTrack.title} ... />
     ...
     <img src={track.coverImage} alt={track.title} ... />
     ```
     *Result:* Because `track.coverImage` is `undefined`, the browser requests `http://localhost:5173/undefined` (returning 404 HTML), rendering a **broken image icon**!

### 2.3 The "0:00" vs "0:14" Timer Discrepancy
1. **Queue Card:** Displays `track.durationFormatted`. Since `duration: 0` in MongoDB, Mongoose defaults `durationFormatted: "0:00"`. The card renders static catalogue text: `0:00`.
2. **Bottom Player Scrubber:** Displays `formatTime(currentTime)`. When YouTube starts playing `mXkbWKr5ovU`, `YouTubePlayer.jsx` starts polling `playerRef.current.getCurrentTime()` every 400ms. At second 14, `currentTime = 14`, so the player scrubber renders `0:14`.
3. Furthermore, YouTube's `onReady` and `onStateChange` report `playerRef.current.getDuration() = 360` (6 minutes), but `setDuration` in `PlayerContext` only updates the local player bar state; it does not retroactively rewrite the immutable `currentTrack` object in the queue.

---

## 3. Investigation 2 — Search-to-Player Flow

### 3.1 Trace: Search Click to Now Playing
1. User enters `"Sonu Nigam"` or `"Main Hoon Na"` in the search input in [Search.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/pages/Search.jsx#L96-L129).
2. The search query fetches songs from `/api/songs/unified-search` and `/api/songs/search`.
3. In `searchResults.songs`, matching songs appear in sequential relevance order:
   - Index 0: `Tumse Milke Dil Ka`
   - Index 1: `Main Hoon Na`
   - Index 2: `Tu Jahaan`
4. The user clicks on the row for `Main Hoon Na`:
   ```javascript
   // In Search.jsx line 400:
   <TrackRow track={track} index={i} playlistContext={searchResults.songs} />
   ```
5. `TrackRow.handleRowClick` executes:
   ```javascript
   playTrack(track, playlistContext); // newQueue is searchResults.songs!
   ```
6. In [PlayerContext.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/context/PlayerContext.jsx#L441-L448):
   ```javascript
   if (newQueue && newQueue.length > 0) {
     const normQueue = playableNewQueue.map(...);
     setQueue(normQueue); // <--- ENTIRE QUEUE REPLACED WITH SEARCH RESULTS!
     const index = normQueue.findIndex(...);
     setQueueIndex(index);
   }
   ```
7. **Observed Outcome:**
   - The previous queue (which contained `Hardum Humdum`, `Dil Bechara`, `Taare Ginn`) was completely replaced by `searchResults.songs`.
   - `Main Hoon Na` became `Now Playing` (`queueIndex = 1`).
   - `Tu Jahaan` (at index 2) became the immediate upcoming track.
   - If the user wanted to append `Main Hoon Na` without replacing the queue, they should click the **"Add to Queue"** or **"Play Next"** hover buttons instead of clicking the row.

---

## 4. Investigation 3 — Queue Transitions & Invariants

Simulations of queue state transitions were verified:
1. **Initial Mount:**
   - 11 mock songs loaded. `queueIndex = 0`.
   - `upcomingCount = queue.length - 1 - queueIndex = 10`.
   - (If cleared or at last track, `upcomingCount = 0`).
2. **Add to Queue (`addToQueue`):**
   - User adds `Hardum Humdum` to an empty upcoming queue.
   - `queue.push(track)`.
   - `upcomingCount` increments from `0` to `1`. (PASS).
3. **Play Next (`playNext`):**
   - Inserts track at `queueIndex + 1`.
   - `upcomingCount` increments by 1.
   - Calling `nextTrack()` immediately selects this inserted track. (PASS).
4. **Row Click with Context (`playTrack(track, list)`):**
   - Replaces `queue` with `list`.
   - Sets `queueIndex` to track's index in `list`.
   - `upcomingCount` becomes `list.length - 1 - index`. (PASS).
5. **Clear Queue (`clearUpcomingQueue`):**
   - Slices `queue = queue.slice(0, queueIndex + 1)`.
   - `upcomingCount` immediately becomes `0`.
   - Previously played history and currently playing track remain preserved. (PASS).

---

## 5. Investigation 4 — YouTube Playback & Event Flow

Inspection of [YouTubePlayer.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/YouTubePlayer.jsx):
1. **Playback Initialization:**
   - Official YouTube IFrame API script is dynamically loaded via `https://www.youtube.com/iframe_api`.
   - `new window.YT.Player(containerRef.current, { videoId, events: { onStateChange, onError } })` instantiates the official player.
2. **State Event Handling:**
   - `PLAYING` (State 1): `setIsPlaying(true)`, clears error, polls `getCurrentTime()` every 400ms, updates duration via `player.getDuration()`.
   - `PAUSED` (State 2): `setIsPlaying(false)`, stops polling.
   - `BUFFERING` (State 3): YouTube manages buffering internally; no state corruption.
   - `ENDED` (State 0): Calls `handleTrackEnd()`. If `repeatMode === "one"`, seeks to 0 and replays. If `"off"` or `"all"`, calls `nextTrack()`.
3. **Stale Closure Mitigation:**
   - `onStateChange` delegates to `handleStateChangeRef.current?.(event)`.
   - Callbacks always read current React state.

---

## 6. Investigation 5 — Shuffle Navigation

Inspection of [PlayerContext.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/context/PlayerContext.jsx#L525-L600):
1. `shuffleHistory` maintains an ordered array of played queue indices.
2. `shufflePointer` points to the current position within `shuffleHistory`.
3. Clicking **Next** in shuffle mode:
   - If user previously clicked Previous (`shufflePointer < shuffleHistory.length - 1`), it advances forward in the existing history (`shufflePointer + 1`).
   - If at the end of history, it selects an unplayed candidate from `queue` and appends to `shuffleHistory`.
4. Clicking **Previous** in shuffle mode:
   - If `currentTime > 3`, seeks to 0.
   - If `shufflePointer > 0`, decrements `shufflePointer` and jumps to `shuffleHistory[shufflePointer]`.
   - Original queue order is completely untouched and never corrupted.

---

## 7. Investigation 6 — Regression Suite & Build Status

All 4 test suites and the frontend build were executed without changes:

| Suite / Check | Command | Result | Details |
| :--- | :--- | :---: | :--- |
| **Player & Queue Suite** | `node backend/scripts/testPlayerPlaybackQueueSuite.cjs` | **14/14 PASS (100%)** | All 14 reliability requirements verified. |
| **Era Card Sync Suite** | `node backend/scripts/testEraCardSyncSuite.cjs` | **6/6 PASS (100%)** | 4,800 total / 2,826 Hindi baseline verified. |
| **Era Discovery Suite** | `node backend/scripts/testEraDiscoverySuite.cjs` | **10/10 PASS (100%)** | Era boundary queries and filters verified. |
| **Playback Authorization Audit** | `node backend/scripts/verifyLivePlaybackAuthorization.cjs` | **PASS (100%)** | Mode 1 authorized, Mode 2 blocked, audio stripped. |
| **Frontend Production Build** | `npm run build` | **PASS (100%)** | Vite built production bundle in 724ms (0 errors). |
| **Dev Server Status** | `curl -I :5001` & `:5173` | **PASS (HTTP 200)** | Both dev servers active and healthy. |

---

## 8. Prioritized Recommendations for Future Implementation (No Changes Made in this Phase)

### Priority 1: Frontend Thumbnail & Duration Fallbacks in `QueueDrawer.jsx`
1. **Fallback Image Extraction in `QueueDrawer.jsx`:**
   Instead of raw `currentTrack.coverImage` and `track.coverImage`, resolve image URL with a fallback helper:
   ```javascript
   const getTrackCover = (t) => {
     if (!t) return 'https://images.unsplash.com/...';
     const vid = t.youtubeVideoId || t.videoId || t.playbackSources?.youtube?.videoId;
     return t.coverImage || t.image || t.thumbnailUrl || (
       vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : 'https://images.unsplash.com/...'
     );
   };
   ```
2. **Dynamic Duration Formatting in `QueueDrawer.jsx`:**
   For `currentTrack`, if `durationFormatted` is `"0:00"` or missing, derive it from `duration` in `PlayerContext`:
   ```javascript
   const formatTrackDuration = (t, liveDuration = null) => {
     if (liveDuration && liveDuration > 0) {
       const m = Math.floor(liveDuration / 60);
       const s = Math.floor(liveDuration % 60);
       return `${m}:${s < 10 ? '0' : ''}${s}`;
     }
     if (t?.durationFormatted && t.durationFormatted !== '0:00') return t.durationFormatted;
     if (t?.duration && t.duration > 0) {
       const m = Math.floor(t.duration / 60);
       const s = Math.floor(t.duration % 60);
       return `${m}:${s < 10 ? '0' : ''}${s}`;
     }
     return '3:30'; // Sensible default for songs awaiting duration polling
   };
   ```

### Priority 2: Controlled Database Metadata Enrichment (Phase 7G.7)
When authorized by the user in a future phase:
- Run a safe, additive MongoDB update script for the 326 Phase 7G documents to populate:
  - `coverImage: "https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg"`
  - Default average duration or scraped oEmbed metadata (e.g., `240` / `"4:00"`).

### Priority 3: Search Row Click vs Add to Queue UX Clarity
- Add a tooltip or subtle prompt when clicking a track row in search results to inform users that row clicks load the entire search results list into the queue, whereas the hover `+` button appends to the current queue.

---

## 9. Compliance Confirmation

- **Code Modifications:** ZERO files were modified or committed.
- **MongoDB Modifications:** ZERO documents were added, modified, or removed. Total catalogue remains 4,800.
- **Licensing & Playback Policies:** Preserved untouched.
- **Servers:** Both frontend (`5173`) and backend (`5001`) remain continuously running.
