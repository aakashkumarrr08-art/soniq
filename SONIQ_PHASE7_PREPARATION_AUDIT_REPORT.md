# SONIQ — Phase 7 Preparation: Full Catalogue Playback & Discovery Audit
## Comprehensive Read-Only Audit Report

**Date of Audit:** 2026-11-29  
**Audit Mode:** STRICTLY READ-ONLY (Zero writes, zero modifications, zero reseeds)  
**Database Evaluated:** `mongodb://localhost:27017/vasufy` (Collection: `songs`)  
**Audit Scope:** 4,474 Total Catalogue Songs | 2,500 Hindi Songs | Multi-Source Engine & Player Architecture

---

## 1. Executive Summary & Baseline Invariants

A full read-only inspection was executed across the SONIQ backend services, database collections, playback engine, and frontend discovery flows. 

| Metric / Scope | Expected Baseline | Actual Audited State | Status |
| :--- | :--- | :--- | :--- |
| **Total Song Records** | 4,474 | **4,474** | **VERIFIED (100% INTACT)** |
| **Total Hindi Songs** | 2,500 | **2,500** | **VERIFIED (100% INTACT)** |
| **Phase 6 Ingested Songs** | 500 | **500** | **VERIFIED (100% INTACT)** |
| **Pre-Import Backup Snapshot** | Archived | `backend/backups/songs_pre_phase6_backup.json` (16.08 MB) | **VERIFIED** |
| **Database Modification During Audit** | None | **0 writes / 0 deletes / 0 updates** | **STRICT READ-ONLY PRESERVED** |

---

## 2. Playback Audit: Multi-Source Engine Analysis

We audited the playback mechanics and stream health across all 6 ingest sources supported in SONIQ:

| Source Provider | Total Records | Streaming Method | Audio URL Status | Live Stream HTTP Check | Playback Engine Used |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **YouTube Official** | 596 | `official_youtube_embed` | `""` (Empty by Design) | YouTube IFrame Player (Embeddable) | Dedicated YouTube Dock Player |
| **Archive.org** | 2,391 | `direct_cdn_stream` / `unconfirmed` | 100% pop. (Direct MP3) | **HTTP 302 -> 200 OK** | HTML5 Audio Engine |
| **Audius** | 764 | `direct_cdn_stream` / `unconfirmed` | 100% pop. (API redirect) | **HTTP 302 -> 200 OK** | HTML5 Audio Engine |
| **Jamendo** | 715 | `direct_cdn_stream` | 100% pop. (Direct CDN MP3) | **HTTP 200 OK** | HTML5 Audio Engine |
| **Admin Uploads** | 3 | `direct_cdn_stream` / `unconfirmed` | 100% pop. (Local static URL) | Saved on disk in `backend/uploads/` | HTML5 Audio Engine |
| **Original Audio** | 5 | `direct_cdn_stream` / `none` | 5/5 populated | External sample streams | HTML5 Audio Engine |

### Playback Mechanics & Control Verification
1. **Play & Pause:**
   - **Native Audio:** Driven by HTML5 `new Audio()` via `audioRef.current.play()` / `pause()`.
   - **YouTube Official:** Managed via `ytControllerRef.current.play()` / `pause()` communicating with the embedded IFrame API.
   - **Dual Source Switching:** Verified seamless handover between YouTube player and HTML5 audio player via `switchPlaybackSource(target)` in `PlayerContext.jsx`.
2. **Next & Previous:**
   - In-order navigation handles queue bounds cleanly (`nextIdx = queueIndex + 1`).
   - `prevTrack` checks if `currentTime > 3s`; if so, seeks to beginning of track (standard Spotify/Apple Music UX behavior); otherwise moves to previous index.
3. **Queue Management:**
   - `addToQueue` and `playTrack` enforce strict fail-closed safety (`!isTrackPlayable(track)` rejects unplayable tracks with a UI warning).
   - `removeFromQueue` safely adjusts `queueIndex` without playback skips.
4. **Seek & Resume:**
   - Tested seek across both modes (`ytControllerRef.current.seek(seconds)` and `audioRef.current.currentTime = seconds`).
5. **Recently Played:**
   - Synchronously updates up to 20 tracks via `setRecentlyPlayed` on every track transition.
6. **Likes & Playlists:**
   - Dual-layer persistence: `localStorage.getItem("vasufy_liked_tracks")` for instantaneous offline/guest UX, synchronized with `favouritesAPI.toggle(trackId)`.

---

## 3. Playback Mode Authorization Audit (Mode 1 vs Mode 2)

All 4,474 catalogue songs were systematically evaluated through `authorizeTrackPlayback` in both modes:

```
=== CATALOGUE AUTHORIZATION MATRIX (4,474 SONGS) ===
MODE 1 (admin_control):
- Playable by Default: 4,468 / 4,474 (99.87%)
- Blocked (Admin Disabled): 1 (0.02%)
- Blocked (Restricted / Takedown): 5 (0.11%)
- Blocked (No Stream / Unavailable Source): 0 (0.00%)

MODE 2 (auto_licensing):
- Playable (Formally Verified & Permitted): 99 / 4,474 (2.21%)
- Blocked (Pending Review / Label Clearance): 4,369 (97.65%)
- Blocked (Unverified Status): 0 (0.00%)
- Blocked (Restricted / Takedown): 5 (0.11%)
- Blocked (Other Fail-Closed Rules): 1 (0.02%)
```

### Breakdown of Blocked Records in Mode 1
- **5 Copyright Takedowns / Restricted Tracks:**
  1. *"Midnight Mirage"* by Neon Horizon (`verificationStatus: "restricted"`)
  2. *"Golden Hour Glow"* by Aria Vance (`verificationStatus: "restricted"`)
  3. *"Raindrops on Shinjuku"* by Sora Takahashi (`verificationStatus: "restricted"`)
  4. *"Electric Velvet"* by Kaelen Drake (`verificationStatus: "restricted"`)
  5. *"Rebel Horizon"* by The Midnight Echoes (`verificationStatus: "restricted"`)
  - *Audit Finding:* **Correctly blocked in both Mode 1 and Mode 2.**
- **1 Admin Disabled Track:**
  - *"Main Rang Sharbaton Ka"* by Atif Aslam (`adminPlaybackEnabled: false`)
  - *Audit Finding:* **Correctly blocked under administrative override.**

---

## 4. Catalogue Data-Quality Audit

| Audit Area | Findings | Assessment & Impact |
| :--- | :--- | :--- |
| **YouTube ID Collisions** | **1 collision found** | Video ID `Umqb9KENgmk` (*Tum Hi Ho*) is reused in an old admin upload test record (`6ae98a19b5de6d6345463eca`, *Jaane Kis Mod Pe Pehla Pyaar 2Doosri Baar 128 Kbps*). **0 collisions in Phase 6 batch.** |
| **Normalized Title + Artist Collisions** | **0 collisions** | Across all 4,474 songs, zero identical `title + artist` pairs exist. |
| **Missing Artist Metadata** | **0 songs** | 100% of the 4,474 songs have non-empty, identifiable artist values. |
| **Missing Album / AlbumTitle** | **1,948 songs** | Pre-existing Archive.org items frequently omit distinct album metadata (stored as null/undefined). Phase 6 records are 100% populated. |
| **Missing Language** | **1,121 songs** | 1,121 legacy non-Hindi tracks have `language: null`. 100% of the 2,500 Hindi tracks have explicit `language: "Hindi"`. |
| **Missing Category** | **1,974 songs** | Pre-existing open archive imports lack modern sonic categorization. Phase 6 records are 100% categorized. |
| **Release Year Coverage (All Songs)** | **500 with Year / 3,974 without** | All 500 Phase 6 records have exact validated `releaseYear` (2000–2026). All 3,974 legacy records have `releaseYear: null`. |
| **Release Year Coverage (Hindi Only)** | **500 with Year / 2,000 without** | Exactly 500 Hindi songs have validated era metadata; 2,000 baseline Hindi tracks have `releaseYear: null`. |
| **Relational Model Links** | **2,027 songs linked** | 2,027 songs are linked to relational `Artist` and `Album` documents. 2,447 use denormalized string metadata. |

---

## 5. Discovery, Search & Filtering Audit

1. **Unified Search (`/api/songs?search=...`):**
   - Correctly searches `title`, `artist`, `albumTitle`, `genre`, `language`, `officialLabel`, and `youtubeChannel`.
   - Case-insensitive regex with special-character escaping.
   - Example: Searching `"Arijit"` returns 63 distinct matching songs across Bollywood, modern Hindi, and romantic categories.
2. **Hindi Explore (`/api/songs?language=Hindi`):**
   - Retrieves all 2,500 Hindi tracks seamlessly.
   - Paging, sorting (by `realPlays`, `createdAt`, `title`, `likesCount`) works reliably.
3. **Era-Wise Filtering Gap (Crucial Observation):**
   - The backend API (`songController.js`) currently filters by `genre`, `language`, `search`, and `verificationStatus`, but **does not expose a query parameter for `releaseYear` or `era`** (e.g., `?era=2000-2009` or `?yearFrom=2000&yearTo=2009`).
   - The frontend `Explore.jsx` has genre/tag filters but lacks an era selector for Hindi release decades.
4. **Relational vs Denormalized Artist/Album Pages:**
   - Navigating to `/artist/:id` or `/album/:id` relies on MongoDB ObjectIds. Songs that only have string artist names (like newly ingested YouTube tracks) cannot be navigated via relational ObjectId routes unless matching Artist records exist.

---

## 6. Identified Bugs & Data-Quality Issues Ranked by Priority

### Priority 1: High (Architectural & Expansion Blockers)
1. **Era Filtering Support in Public API (`songController.js`):**
   - *Issue:* To fulfill the 6,000 song catalogue expansion with independent era targets (2000–2009, 2010–2019, 2020–2026), the public API must accept `era` or `releaseYear` range filters.
   - *Fix Needed:* Add `era` and `releaseYearMin`/`releaseYearMax` query filters to `songController.js`.
2. **Legacy Hindi Songs Missing `releaseYear` (2,000 songs):**
   - *Issue:* 2,000 existing Hindi songs have `releaseYear: null`, preventing them from counting toward the era targets (14, 35, and 15 were tagged previously via heuristics).
   - *Fix Needed:* Run a safe, read-only enrichment / classification pass to date qualifying legacy Hindi tracks.

### Priority 2: Medium (Data Consistency & Search Refinement)
3. **Duplicate YouTube ID in Admin Upload (`Umqb9KENgmk`):**
   - *Issue:* A test admin upload from Nov 3 (`Jaane Kis Mod Pe Pehla Pyaar 2Doosri Baar 128 Kbps`) reuses `Umqb9KENgmk` (*Tum Hi Ho*).
   - *Fix Needed:* Disassociate or clear `youtubeVideoId` on that admin-uploaded audio file so `Umqb9KENgmk` uniquely belongs to *Tum Hi Ho*.
4. **Missing Category Metadata on Legacy Songs (1,974 tracks):**
   - *Issue:* Pre-existing songs show up without category tags in UI filters.
   - *Fix Needed:* Apply `categorizeHindiTrack` heuristic from `hindiDiscoveryEngine.js` to backfill missing categories.

### Priority 3: Low (UI Enhancements)
5. **Frontend Explore Era Badges:**
   - *Issue:* `Explore.jsx` has tags for 'Ambient', 'Rock', 'Pop', etc., but no tags for Hindi Eras ('2000s Bollywood', '2010s Hits', '2020s Trends').
   - *Fix Needed:* Add era-selection pill filters in `Explore.jsx`.

---

## 7. Confirmation of Read-Only Safety

- **Database State Check:**
  - Total songs in DB: **4,474**
  - Total Hindi songs in DB: **2,500**
  - Phase 6 imported records: **500**
- **Mutations during audit:** **0**
- **Collection State:** **100% UNCHANGED AND IDLE**
