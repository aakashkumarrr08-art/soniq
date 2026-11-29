# SONIQ — Phase 7D.1: MongoDB-Based Duplicate & Quality Audit Report
## Deep Read-Only Audit of 500 Candidates Against Live MongoDB Catalogue

**Phase:** Phase 7D.1 (MongoDB Duplicate & Quality Audit)  
**Execution Timestamp:** 2026-11-29T03:21:30+05:30  
**Operation Mode:** Read-Only Audit (Zero Database Mutations)  
**Target Database:** `mongodb://localhost:27017/vasufy`  
**Target Collection:** `vasufy.songs`  
**Delivered Manifests:**
- [SONIQ_PHASE7D1_APPROVED.csv](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/SONIQ_PHASE7D1_APPROVED.csv) (326 validated clean songs)
- [SONIQ_PHASE7D1_DUPLICATES.csv](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/SONIQ_PHASE7D1_DUPLICATES.csv) (169 exact duplicate matches)
- [SONIQ_PHASE7D1_POSSIBLE_DUPLICATES.csv](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/SONIQ_PHASE7D1_POSSIBLE_DUPLICATES.csv) (5 heuristic/spelling matches)
- [SONIQ_PHASE7D1_INVALID.csv](file:///Users/aakashkumar/Desktop/New%20Folder%20With%20Items/3rd%20semester/VASUFY/SONIQ_PHASE7D1_INVALID.csv) (0 invalid sources)

---

## 1. Executive Summary

In Phase 7D.1, all **500 Phase 7D candidate songs** were extracted and subjected to a deep, multi-factor comparison against the full live database of **4,474 MongoDB documents** (including all 2,500 existing Hindi songs). 

Rather than relying solely on indexed video IDs or superficial title lookups, this audit performed:
1. Exact YouTube Video ID comparison across all playback sources, external IDs, and source mappings.
2. Normalized title and artist comparison (`NFD` unicode normalization, diacritic stripping, punctuation collapse, noise word stripping).
3. Alternate spelling resolution (e.g., *Abhijeet* vs. *Abhijeet Bhattacharya*, *Rashid Khan* vs. *Ustad Rashid Khan*).
4. Substring and tokenized Jaccard similarity evaluation across title and artist combinations.
5. Cross-candidate comparison within the batch of 500 to detect intra-batch duplications.
6. Validation of playback stream source health and public embed permissions.

### Summary Classification Counts:

| Classification | Count | Percentage | Description |
| :--- | :---: | :---: | :--- |
| **APPROVED** | **326** | **65.2%** | Genuine new additions with zero matches in MongoDB or batch. |
| **EXACT_DUPLICATE** | **169** | **33.8%** | Direct normalized title and primary artist match against existing MongoDB songs. |
| **POSSIBLE_DUPLICATE** | **5** | **1.0%** | Near-exact title/artist matches with spelling/honorific variations. |
| **DISTINCT_VERSION** | **0** | **0.0%** | Distinct acoustic/remix recordings. |
| **INVALID_SOURCE** | **0** | **0.0%** | Malformed video IDs or blocked embeds (all 500 are valid public embeds). |
| **INSUFFICIENT_EVIDENCE** | **0** | **0.0%** | Missing metadata, year, or era evidence. |
| **Total Candidates Audited** | **500** | **100.0%** | Complete candidate manifest verified. |

---

## 2. Classification Breakdown by Era

| Release Era | Total Audited | APPROVED | EXACT_DUPLICATE | POSSIBLE_DUPLICATE | INVALID |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **2000–2009 (Era 1)** | 100 | **64** | 32 | 4 | 0 |
| **2010–2019 (Era 2)** | 200 | **133** | 66 | 1 | 0 |
| **2020–2026 (Era 3)** | 200 | **129** | 71 | 0 | 0 |
| **Total** | **500** | **326** | **169** | **5** | **0** |

---

## 3. Analysis of Deduplication Findings

### 3.1 Exact YouTube Video ID Duplicates (0 Collisions)
- **Finding:** **0 out of 500 candidates** had an exact YouTube video ID collision with MongoDB.
- **Why:** The initial discovery filter successfully screened all 596 active YouTube video IDs in MongoDB.

### 3.2 Exact Title + Artist Duplicates (169 Collisions)
- **Finding:** **169 candidates** represent different YouTube uploads of songs that already exist in the MongoDB database under non-YouTube or legacy audio sources (e.g., Internet Archive, Jamendo, Audius, or earlier Phase 6 imports).
- **Representative Examples Identified:**
  - Candidate: *"O Humdum Suniyo Re"* by KK (YT: `jjqVpuOegOo`)  
    Matches MongoDB: `"O Humdum Suniyo Re"` by KK (`6b0b32f7fc8c36ce23ae77ea`)
  - Candidate: *"Dil Ko Tumse Pyar Hua"* by Roop Kumar Rathod (YT: `ED8DrK88ODs`)  
    Matches MongoDB: `"Dil Ko Tumse Pyar Hua"` by Roop Kumar Rathod (`6b0b32f7fc8c36ce23ae77de`)
  - Candidate: *"Mitwa"* by Udit Narayan (YT: `UefzeDewC94`)  
    Matches MongoDB: `"Mitwa"` by Udit Narayan (`6b0b32f7fc8c36ce23ae77d8`)
  - Candidate: *"Radha Kaise Na Jale"* by Asha Bhosle (YT: `OTaYCjy9vXg`)  
    Matches MongoDB: `"Radha Kaise Na Jale"` by Asha Bhosle (`6b0b32f7fc8c36ce23ae77d9`)
  - Candidate: *"Ghanan Ghanan"* by Udit Narayan (YT: `EouiI35p4Hc`)  
    Matches MongoDB: `"Ghanan Ghanan"` by Udit Narayan (`6b0b32f7fc8c36ce23ae77da`)
  - Candidate: *"Tum Hi Aana"* by Jubin Nautiyal (YT: `0Gf2qS8i4qQ`)  
    Matches MongoDB: `"Tum Hi Aana"` by Jubin Nautiyal (`6b0b32f7fc8c36ce23ae793b`)
- **Disposition:** Excluded from `SONIQ_PHASE7D1_APPROVED.csv` and documented in `SONIQ_PHASE7D1_DUPLICATES.csv` to avoid adding duplicate tracks to the catalogue.

### 3.3 Possible Duplicates (5 Heuristic Matches)
- **Finding:** **5 candidates** matched existing database records through fuzzy name normalization and token matching:
  1. Candidate: *"Suno Na Suno Na"* by Abhijeet (YT: `wbbgTsMihO0`)  
     Matches MongoDB: `"Suno Na Suno Na"` by *Abhijeet Bhattacharya* (`6b0b32f7fc8c36ce23ae77ff`)
  2. Candidate: *"Aashiq Banaya Aapne"* by Himesh Reshammiya (YT: `0bAVd9jJE2Q`)  
     Matches MongoDB: `"Aashiq Banaya Aapne Title"` by *Himesh Reshammiya* (`6b0b32f7fc8c36ce23ae7825`)
  3. Candidate: *"Dilbara"* by Abhijeet (YT: `3ndMxzFd2go`)  
     Matches MongoDB: `"Dilbara"` by *Abhijeet Bhattacharya* (`6b0b32f7fc8c36ce23ae780d`)
  4. Candidate: *"Aaoge Jab Tum"* by Ustad Rashid Khan (YT: `WPwTPhFMm3k`)  
     Matches MongoDB: `"Aaoge Jab Tum"` by *Rashid Khan* (`6b0b32f7fc8c36ce23ae7845`)
  5. Candidate: *"I Hate Luv Storys"* by Vishal Dadlani (YT: `WP4MHSJZiTY`)  
     Matches MongoDB: `"I Hate Luv Storys Title"` by *Vishal Dadlani* (`6b0b32f7fc8c36ce23ae787c`)
- **Disposition:** Isolated into `SONIQ_PHASE7D1_POSSIBLE_DUPLICATES.csv` to preserve high catalogue quality without false positive inclusions.

---

## 4. Approved Catalogue Quality & Profile

The **326 Approved Candidates** represent verified, novel Hindi catalogue additions with complete metadata provenance:

### 4.1 Leading Artists in Approved Roster:
- **Arijit Singh:** 33 tracks
- **Vishal Dadlani:** 16 tracks
- **Udit Narayan:** 12 tracks
- **KK:** 11 tracks
- **Sonu Nigam:** 9 tracks
- **Anuv Jain:** 8 tracks
- **Sukhwinder Singh:** 7 tracks
- **Sunidhi Chauhan:** 7 tracks
- **Atif Aslam:** 6 tracks
- **Mohit Chauhan:** 6 tracks

### 4.2 Stream & Embed Verification:
- **Embed Permission:** 100% (326/326) confirmed `embeddability: "EMBED_ALLOWED"` with active iframe playback tags.
- **Audio Protection:** Direct audio extraction is strictly disabled (`enabled: false`), preventing copyright infringement and ensuring adherence to Mode 1 official iframe player standards.
- **Rights Classification:** Preserved as `PENDING_LABEL_CLEARANCE` (`verificationStatus: "VERIFIED_CANDIDATE"`).

---

## 5. Database Immutability Check

A verification query confirmed zero mutations during the entire audit run:

```
Pre-Audit Count:   4,474 total songs | 2,500 Hindi songs
Post-Audit Count:  4,474 total songs | 2,500 Hindi songs
Mutations Detected: 0 inserts, 0 updates, 0 deletions
Status: STRICT IMMUTABILITY PRESERVED
```

---

## 6. Next Steps & Import Recommendations

1. **Option A (Import 326 Approved Tracks):** Import only the 326 validated, zero-collision tracks from `SONIQ_PHASE7D1_APPROVED.csv`.
2. **Option B (Replenish & Complete Batch to Exactly 500):** If a full batch of 500 novel additions is required, run a discovery top-up for the 174 excluded slots (36 in Era 1, 67 in Era 2, 71 in Era 3) with pre-screened exclusion keys before final import.

*No imports or database updates will be carried out without explicit instruction.*
