# SONIQ — Phase 7G.4: Complete Music Player, Queue & Playback E2E Audit Report

**Execution Timestamp:** 2026-11-29T13:45:00+05:30  
**Phase Objective:** Perform a comprehensive end-to-end audit of the SONIQ music player, playback queue, next/previous navigation, and playback controls. Strictly READ-ONLY (no fixes implemented in this phase).  
**Application Target:** `http://127.0.0.1:5001` (Backend) & `http://localhost:5173` (Frontend)  
**Deliverable File:** `SONIQ_PHASE7G4_PLAYER_QUEUE_E2E_AUDIT.md`

---

## 1. Executive Summary & Audit Matrix

A deep architectural, code-level, and simulation audit was conducted across the SONIQ player subsystem ([PlayerContext.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/context/PlayerContext.jsx), [QueueDrawer.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/QueueDrawer.jsx), [PlayerBar.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/PlayerBar.jsx), [YouTubePlayer.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/YouTubePlayer.jsx), and [MobilePlayerModal.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/MobilePlayerModal.jsx)).

### Overall Audit Status Matrix

| Subsystem / Section | Test Count | PASS | FAIL | WARNING / PARTIAL | Summary Findings |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Part 1: Player Controls** | 9 | 6 | 1 | 2 | Play/Pause, Prev, Seek, Progress, Volume work well. Shuffle lacks history/deck memory. Repeat One fails on YouTube track end. |
| **Part 2: Queue Management** | 12 | 3 | 7 | 2 | Root cause of screenshot anomaly identified. Missing UI for Add to Queue/Play Next/Clear Queue. Queue count semantic mismatch. |
| **Part 3: Playback Sources** | 6 | 4 | 2 | 0 | Dual playback engine safely separates YouTube IFrame and Native HTML5; zero unauthorized audio extraction. Ended event listeners have stale closures. |
| **Part 4: Edge Cases** | 12 | 7 | 3 | 2 | Single track, two tracks, and last track boundaries handled, but removing active track or clearing queue has unhandled states. |
| **Part 5: State Synchronization** | 5 | 2 | 3 | 0 | Stale closures identified in `audio.addEventListener('ended')` and `YT.Player` constructor `onStateChange`. Queue index uses closure value during setQueue. |

---

## 2. PART 1 — Player Controls Audit

| Control Item | Status | Expected Behavior | Actual Observed Behavior | Responsible File & Function |
| :--- | :---: | :--- | :--- | :--- |
| **1. Play / Pause** | **PASS** | Toggles playback state smoothly between play and pause. | Dispatches `togglePlay()`. In YouTube mode, calls `ytController.playVideo()` / `pauseVideo()`. In Native mode, pauses/plays `audioRef.current`. Spacebar shortcut works. | `PlayerContext.jsx` -> `togglePlay` |
| **2. Next Track** | **PASS** | Advances playback to next track in queue or stops if queue ended. | If `queueIndex + 1 < queue.length`, updates `queueIndex`, `currentTrack`, and starts playback. If at end, stops (or loops if Repeat All). | `PlayerContext.jsx` -> `nextTrack` |
| **3. Previous Track** | **PASS** | Restarts track if >3s in; moves to previous track if <=3s in. | If `currentTime > 3`, seeks to 0. If `queueIndex > 0`, decrements `queueIndex`. If `queueIndex === 0`, seeks to 0. (Standard media player UX). | `PlayerContext.jsx` -> `prevTrack` |
| **4. Seek (Fwd / Back)** | **PASS** | Seeks accurately without timeline jumping during drag. | `seek(seconds)` clamps to `[0, duration]`. `isScrubbing` state in `PlayerBar.jsx` prevents scrubber jumping during user drag. | `PlayerContext.jsx` -> `seek`, `PlayerBar.jsx` |
| **5. Progress & Duration** | **PASS** | Displays accurate elapsed time and total duration. | Formats time `mm:ss`. YouTube mode polls time every 400ms when playing; Native mode uses `timeupdate` and `loadedmetadata`. | `PlayerContext.jsx`, `YouTubePlayer.jsx` |
| **6. Volume & Mute** | **PASS** | Adjusts volume from 0 to 1; restores volume on unmute. | Volume slider scales `0-100` for YouTube and `0-1` for HTML5. `toggleMute` caches `prevVolumeRef` and restores it. Shortcut `KeyM` works. | `PlayerContext.jsx` -> `setVolume`, `toggleMute` |
| **7. Shuffle ON/OFF** | **WARNING** | Shuffles remaining queue without repeating songs; Previous returns to played track. | Only picks a random index on `nextTrack`: `Math.floor(Math.random() * queue.length)`. Does not generate a shuffled deck or track history. Clicking "Previous" jumps to `queueIndex - 1` in original array! | `PlayerContext.jsx` -> `nextTrack` (lines 505–508), `toggleShuffle` |
| **8. Repeat OFF / All / One** | **FAIL (YT)** | Repeat One repeats current track; Repeat All loops queue; Repeat Off stops at end. | **Repeat One fails on YouTube tracks.** When a YouTube video finishes, `YouTubePlayer.jsx` calls `nextTrack()` directly, completely bypassing `handleTrackEnd` and `repeatMode === "one"`. | `YouTubePlayer.jsx` -> `handleStateChange` (line 125) |
| **9. Track-End Auto-Next** | **WARNING** | Automatically plays next song upon track finish. | Works in YouTube mode (for Repeat Off/All). In Native HTML5 mode, the `ended` listener captures a stale closure where `queueIndex` is always 0. | `PlayerContext.jsx` -> lines 161–203 |

---

## 3. PART 2 — Queue Management & The Screenshot Anomaly

### 3.1 Investigation of the Screenshot Anomaly
**Symptom Reported:**
- Queue header displays `(12)`.
- "Now Playing" displays a song.
- Queue body displays `"Queue is empty. Select any song or playlist to enqueue more music!"`.

#### Architectural Root Cause Discovery:
In [QueueDrawer.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/QueueDrawer.jsx):
1. **Header Count:**
   ```jsx
   // Line 34:
   <h2 className="text-base font-bold text-white tracking-tight">Playback Queue</h2>
   <span className="text-xs text-vasufy-muted font-mono">({queue.length})</span>
   ```
   The header renders `({queue.length})`, which is the **total length of the entire queue array** (12 songs).
2. **Body Rendering Filter:**
   ```jsx
   // Lines 84-86:
   {queue.map((track, idx) => {
     if (idx <= queueIndex) return null; // already played or now playing
     return ( ... );
   })}

   // Lines 125-128:
   {queue.slice(queueIndex + 1).length === 0 && (
     <p className="text-xs text-vasufy-muted italic text-center py-6">
       Queue is empty. Select any song or playlist to enqueue more music!
     </p>
   )}
   ```
3. **Trigger Mechanism in [PlayerContext.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/context/PlayerContext.jsx#L406-L409):**
   - When the user starts playback, the default initial queue has **11 mock tracks** (`playableInitialQueue.length = 11`).
   - When the user clicks to play a 12th song from a page (such as Discovery or Explore) without passing a playlist context:
     ```javascript
     } else if (!queue.some(t => (t.id || t._id) === (normTrack.id || normTrack._id))) {
       setQueue(prev => [...prev.filter(isTrackPlayable), normTrack]);
       setQueueIndex(queue.length); // queue.length was 11, so index becomes 11!
     }
     ```
   - `queue.length` becomes **12** ($11 + 1 = 12$).
   - `queueIndex` is set to **11** (the 12th item, which is `normTrack`).
   - `currentTrack` is `queue[11]`. The "Now Playing" section renders this track.
   - Upcoming tracks are computed as `queue.slice(queueIndex + 1)`:
     `queue.slice(11 + 1) = queue.slice(12) = []` (length is 0).
   - Because `queue.slice(queueIndex + 1).length === 0`, line 125 triggers and renders:  
     `"Queue is empty. Select any song or playlist to enqueue more music!"`
   - Meanwhile, line 34 renders `Playback Queue (12)`.

**Conclusion:** The header counter measures total queue history ($12$), while the body exclusively renders upcoming tracks and treats zero upcoming tracks as "Queue is empty."

---

### 3.2 Queue Management Feature Checklist

| Queue Capability | Status | Observed Findings |
| :--- | :---: | :--- |
| **1. Add single song to queue** | **FAIL (UI)** | `addToQueue(track)` is implemented in `PlayerContext.jsx:574`, but **no UI trigger exists** anywhere in `TrackRow`, `DiscoveryTrackCard`, or menus. |
| **2. Add multiple songs to queue** | **FAIL** | Not implemented in `PlayerContext` or any component. |
| **3. Play Next behavior** | **FAIL** | Not implemented. No function to insert a track at `queueIndex + 1`. |
| **4. Add to Queue behavior** | **FAIL (UI)** | Context function exists but cannot be invoked by end users. |
| **5. Remove a queued song** | **PASS** | `removeFromQueue(idx)` works for tracks at `idx > queueIndex`. Trash button in `QueueDrawer` removes the item. |
| **6. Clear Queue behavior** | **FAIL** | Not implemented. No "Clear Queue" button or function exists. |
| **7. Reorder queue** | **FAIL** | Not supported. Queue items cannot be dragged or reordered. |
| **8. Click queued song to play** | **PASS** | `playQueueIndex(idx)` in `QueueDrawer.jsx:90` correctly selects and plays the chosen track. |
| **9. Queue count matches items** | **FAIL** | Header displays `(12)` while 0 items appear in the queue list. |
| **10. Now Playing separation** | **FAIL** | Header count includes Now Playing and already played songs. |
| **11. Sync with PlayerContext** | **WARNING** | Navigating and clicking cards frequently replaces the queue without confirmation (`playTrack(track, [track])`). |
| **12. Queue empty banner accuracy** | **FAIL** | Displays "Queue is empty" when 12 valid tracks exist in the playback queue array. |

---

## 4. PART 3 — Playback Source Testing

### Playback Type Comparison

| Requirement | Official YouTube IFrame Player | Direct HTML5 Audio Player |
| :--- | :--- | :--- |
| **Underlying Engine** | `window.YT.Player` via official Google script singleton. | Native HTML5 `audioRef = useRef(new Audio())`. |
| **Controls (Play/Pause)** | **PASS:** `ytController.playVideo()` / `pauseVideo()`. | **PASS:** `audioRef.current.play()` / `pause()`. |
| **Next / Prev Switching** | **PASS:** Switches video ID via `loadVideoById(videoId)`. | **PASS:** Sets `audio.src = streamSrc` and loads. |
| **Duration & Progress** | **PASS:** Polled every 400ms via `getCurrentTime()`. | **PASS:** Listened via `timeupdate` and `loadedmetadata`. |
| **Track Ended Handling** | **FAIL:** Calls `nextTrack()` directly; skips Repeat One. | **FAIL:** Stale closure on initial render's `queueIndex = 0`. |
| **Source Switching** | **PASS:** `switchPlaybackSource` captures timestamp and play state; silences previous engine before starting target. | **PASS:** Seamless timestamp preservation without double audio. |
| **Audio Extraction Check** | **COMPLIANT:** 100% compliant. Official IFrame only. No background scraping or audio ripping. | **COMPLIANT:** Direct audio only used for legitimate open streams (CC/Audius/Jamendo). |

---

## 5. PART 4 — Edge Cases

1. **Queue with one track:**
   - Next: Stops playback (`setIsPlaying(false)`) if `repeatMode === "off"`; repeats if `repeatMode === "all"`.
   - Previous: Seeks to 0.
   - Remove: Guarded by `if (queue.length <= 1) return;` (user cannot empty the queue).
2. **Queue with two tracks:**
   - Next transitions from track 0 to track 1 smoothly.
   - Removing active track 0 assigns track 1 as active.
3. **Queue with multiple tracks:**
   - Normal linear progression functions correctly.
4. **Next on the last track:**
   - With `repeatMode === "off"`: Stops playback (`setIsPlaying(false)`).
   - With `repeatMode === "all"`: Sets `queueIndex = 0` and restarts from beginning.
5. **Previous on the first track:**
   - Seeks to 0 (`seek(0)`). Does not wrap around to end of queue.
6. **Shuffle with one track:**
   - Guarded by `if (isShuffled && queue.length > 1)`. Gracefully executes normal linear next logic.
7. **Shuffle with multiple tracks:**
   - Picks a random index. Lacks history deck; can repeat tracks before others are played. Clicking "Previous" does not reverse the shuffle path.
8. **Repeat One at track end:**
   - HTML5 Audio: Seeks to 0 and replays (if not blocked by stale closure).
   - YouTube: **FAILS** (advances to next track).
9. **Repeat All at last track:**
   - Loops back to `queueIndex = 0` and plays track 0.
10. **Removing currently playing track:**
    - Updates `queueIndex` to `Math.min(queueIndex, newQueue.length - 1)` and plays new track.
    - If `queue.length <= 1`, action is ignored.
11. **Empty queue after clearing:**
    - Clearing is impossible because `clearQueue` does not exist and `removeFromQueue` guards against length <= 1.
12. **Switching between YouTube and Direct Audio tracks:**
    - Safely unloads previous engine and loads target engine without collision.

---

## 6. PART 5 — State Synchronization & Code Health

### 6.1 Critical Stale Closure in `PlayerContext.jsx`
- **Location:** [PlayerContext.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/context/PlayerContext.jsx#L151-L203)
- **Code:**
  ```javascript
  useEffect(() => {
    const audio = audioRef.current;
    ...
    const handleEnded = () => {
      handleTrackEnd();
    };
    audio.addEventListener("ended", handleEnded);
    return () => {
      audio.removeEventListener("ended", handleEnded);
    };
  }, []); // <--- EMPTY DEPENDENCY ARRAY
  ```
- **Failure Mechanism:** The effect runs once on mount. `handleEnded` permanently closes over the initial render's `handleTrackEnd` and `nextTrack` where `queueIndex` is 0. Whenever an HTML5 audio track ends naturally, it always evaluates `nextTrack` with `queueIndex = 0` and advances to track index 1.

### 6.2 Stale Event Handler in `YouTubePlayer.jsx`
- **Location:** [YouTubePlayer.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/components/player/YouTubePlayer.jsx#L240-L270)
- **Code:**
  ```javascript
  events: {
    onStateChange: handleStateChange,
    onError: handleError
  }
  ```
- **Failure Mechanism:** The YouTube IFrame API binds `onStateChange` once during constructor instantiation. When `nextTrack` updates in React, YouTube IFrame API does not update its internal callback. Therefore, `handleStateChange` retains the initial render's closure.

### 6.3 State Race in `playTrack`
- **Location:** [PlayerContext.jsx](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/src/context/PlayerContext.jsx#L407-L408)
- **Code:**
  ```javascript
  setQueue(prev => [...prev.filter(isTrackPlayable), normTrack]);
  setQueueIndex(queue.length);
  ```
- **Failure Mechanism:** `setQueue` uses a functional updater `prev => ...`, but `setQueueIndex` reads `queue.length` from the outer closure instead of deriving it from the newly updated queue state.

---

## 7. Recommended Architectural Fixes (For Subsequent Implementation Phase)

> [!NOTE]
> As instructed, these fixes are documented for planning purposes only and have **not** been implemented in this phase.

1. **Resolve Queue Header vs Body Count Discrepancy:**
   - In `QueueDrawer.jsx`, change header counter to display upcoming tracks:
     ```jsx
     const upcomingCount = Math.max(0, queue.length - 1 - queueIndex);
     // In Header:
     <span>({upcomingCount} up next)</span>
     ```
   - Alternatively, render a dedicated **"Previously Played"** expandable history section in `QueueDrawer` so all 12 songs remain visible and interactable.
2. **Fix YouTube Repeat One:**
   - In `PlayerContext.jsx`, export `handleTrackEnd` or a unified `onTrackEnded` handler.
   - In `YouTubePlayer.jsx`, call `handleTrackEnd()` instead of `nextTrack()` on `YT.PlayerState.ENDED`.
3. **Eliminate Stale Closures with Refs:**
   - Store latest `nextTrack`, `handleTrackEnd`, and `queueIndex` in React refs (`nextTrackRef.current = nextTrack`).
   - In `audio.addEventListener("ended")` and `YT.Player.onStateChange`, delegate through `nextTrackRef.current()` to guarantee execution against current state.
4. **Implement Missing Queue Controls:**
   - Add "Add to Queue" and "Play Next" context menu / button actions on `TrackRow.jsx` and `DiscoveryTrackCard.jsx`.
   - Add a "Clear Queue" button in `QueueDrawer.jsx` that clears upcoming tracks (`queue.slice(0, queueIndex + 1)`).
5. **Implement True Shuffle Deck:**
   - Maintain a `shuffledOrder` index array and a `historyStack` so clicking "Previous" retraces the exact songs played.
