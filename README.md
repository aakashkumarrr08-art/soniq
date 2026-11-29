# SONIQ — Music Without Limits

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-brightgreen.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-purple.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8.svg)](https://tailwindcss.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47a248.svg)](https://www.mongodb.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

SONIQ is a modern, high-performance web music streaming platform designed to provide a rich, responsive, and legally compliant listening experience across desktop, tablet, and mobile devices.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [Architecture & Playback Safeguards](#architecture--playback-safeguards)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment Configuration](#environment-configuration)
  - [Installation](#installation)
  - [Running the Application](#running-the-application)
- [API Overview](#api-overview)
- [Music Sources & Attribution](#music-sources--attribution)
- [Licensing & Legal Compliance](#licensing--legal-compliance)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

SONIQ brings together music discovery, curated playlists, era-based exploration, and synchronized playback within a unified, responsive interface. Designed with strict legal compliance at its core, SONIQ uses an authorized Dual-Mode playback engine that guarantees all commercial playback occurs via official player embeds with zero unauthorized extraction or re-hosting of protected audio streams.

---

## Key Features

- **Responsive Music Experience:** Custom Spotify-inspired interface optimized for mobile touchscreens, tablets, and desktop displays.
- **Dynamic Playback Queue:** Full queue drawer with "Now Playing" tracking, "Up Next" preview, "Play Next", non-destructive queue appending, and duplicate track support with collision-free React rendering keys.
- **Playback Controls:** Seek slider, dynamic volume, mute toggle, Repeat One / Repeat All modes, and Shuffle with history back-tracking.
- **Era & Mood Discovery:** Discover tracks by release eras (Historical Core, 2000–2009, 2010–2019, 2020–2026), genres, and moods with synchronized pagination.
- **Unified Search:** Real-time multi-criteria search across titles, artists, and albums with dedicated Top Result action decks.
- **Personal Library:** Liked songs collection, custom user playlists, recently played history, and artist following.
- **Administrative Console:** Backstage dashboard for catalogue management, verification audits, and playback source health monitoring.

---

## Technology Stack

### Frontend
- **Framework:** React 19 with Vite 8
- **Styling:** Tailwind CSS with custom theme variables
- **Icons:** Lucide React
- **Routing:** React Router v7
- **HTTP Client:** Axios

### Backend
- **Runtime:** Node.js (ES Modules)
- **Framework:** Express.js
- **Database:** MongoDB via Mongoose ORM
- **Security:** Helmet, CORS, bcryptjs password hashing, JSON Web Tokens (JWT)
- **Storage Adapter:** S3-compatible object storage (Cloudflare R2) and local fallback

---

## Architecture & Playback Safeguards

SONIQ implements a strict **Dual-Mode Playback Engine**:

```
                  ┌───────────────────────────────┐
                  │    SONIQ Playback Engine      │
                  └──────────────┬────────────────┘
                                 │
           ┌─────────────────────┴─────────────────────┐
           ▼                                           ▼
┌──────────────────────┐                   ┌──────────────────────┐
│  Mode 1: Embed Mode  │                   │ Mode 2: Direct Audio │
│  (Official IFrame)   │                   │ (HTML5 Audio Player) │
└──────────┬───────────┘                   └──────────┬───────────┘
           │                                           │
  Commercial Catalogue                        Verified CC Tracks &
 (YouTube Partner Channels)                   Licensed Artist Uploads
           │                                           │
  Universal Playback                          Direct mp3/aac streams
 (No Audio Extraction)                       (Fail-Closed if Unverified)
```

1. **Mode 1 (Official YouTube Embed):** For catalogue songs verified on official label channels (e.g., T-Series, Zee Music, YRF, Sony Music India), playback is executed entirely via the official YouTube IFrame Player API. Audio is never extracted, proxied, converted, or stored locally.
2. **Mode 2 (Direct HTML5 Audio):** Dedicated to Creative Commons music (Jamendo, Free Music Archive) and authorized direct artist uploads. If licensing clearance is pending (`PENDING_LABEL_CLEARANCE`), Mode 2 is strictly **fail-closed** (`audioUrl = null`), ensuring zero unauthorized streaming.

---

## Project Structure

```
VASUFY/
├── backend/                       # Express API server
│   ├── config/                    # Database, JWT, and cloud storage config
│   ├── controllers/               # Route handlers (auth, songs, playlists, admin)
│   ├── middleware/                # JWT auth, error handling, validation, upload
│   ├── models/                    # Mongoose schemas (Song, Album, Artist, User, Playlist)
│   ├── routes/                    # API route definitions
│   ├── scripts/                   # Automated regression and verification suites
│   ├── services/                  # Business logic (playbackAuth, licensing, adapters)
│   ├── utils/                     # Formatters, token generation, regex helpers
│   ├── .env.example               # Backend environment variables template
│   ├── package.json               # Backend dependencies and scripts
│   └── server.js                  # Backend application entry point
├── public/                        # Static assets (logos, icons, artist portraits)
├── src/                           # React frontend source
│   ├── assets/                    # Static image and SVG assets
│   ├── components/
│   │   ├── admin/                 # Management console panels
│   │   ├── common/                # Shared UI (TrackRow, TrackActionMenu, MusicCard)
│   │   ├── discovery/             # Cards, grids, and recommendation rows
│   │   ├── layout/                # Sidebar, Topbar, MobileDrawer, AppLayout
│   │   └── player/                # PlayerBar, QueueDrawer, YouTubePlayer
│   ├── context/                   # PlayerContext and AuthContext state providers
│   ├── pages/                     # Application views (Home, Search, Explore, Library)
│   ├── services/                  # Frontend API client
│   ├── utils/                     # Formatting and artwork fallback helpers
│   ├── App.jsx                    # Root route configuration
│   ├── index.css                  # Tailwind styles and custom utilities
│   └── main.jsx                   # React application mount
├── index.html                     # HTML entry point
├── package.json                   # Frontend dependencies and scripts
├── tailwind.config.js             # Tailwind design tokens and layout configs
└── vite.config.js                 # Vite bundler configuration
```

---

## Getting Started

### Prerequisites

- **Node.js:** v18.0.0 or higher
- **npm:** v9.0.0 or higher
- **MongoDB:** v6.0 or higher (local instance or MongoDB Atlas cluster)

### Environment Configuration

The backend requires environment variables to configure the database connection, token secrets, and optional third-party providers.

Copy the example configuration:

```bash
cd backend
cp .env.example .env
```

Review and populate `backend/.env`:

```env
# Server
PORT=5001
NODE_ENV=development

# MongoDB Connection String (Local or MongoDB Atlas)
MONGODB_URI=mongodb://localhost:27017/vasufy?directConnection=true

# JWT Authentication (Use a secure, random string >= 32 characters in production)
JWT_SECRET=replace_with_a_secure_random_secret_string
JWT_EXPIRES_IN=7d

# CORS Allowed Client Origin
CLIENT_URL=http://localhost:5173

# Jamendo API (Optional: For Creative Commons track exploration)
JAMENDO_CLIENT_ID=your_jamendo_client_id_here

# Cloudflare R2 / S3 Object Storage (Optional: Defaults to local uploads)
R2_ACCOUNT_ID=your_cloudflare_r2_account_id
R2_ACCESS_KEY_ID=your_cloudflare_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_cloudflare_r2_secret_access_key
R2_BUCKET_NAME=vasufy-music-storage
R2_PUBLIC_DOMAIN=https://media.vasufy.com
```

### Installation

1. Install frontend dependencies:
   ```bash
   npm install
   ```

2. Install backend dependencies:
   ```bash
   cd backend
   npm install
   cd ..
   ```

### Running the Application

1. **Start the Backend Server:**
   ```bash
   cd backend
   npm run dev
   ```
   The backend API will boot at `http://localhost:5001`.

2. **Start the Frontend Development Server:**
   ```bash
   npm run dev
   ```
   The Vite application will start at `http://localhost:5173`.

3. **Build Frontend for Production:**
   ```bash
   npm run build
   ```

---

## API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a new user account with hashed password |
| `POST` | `/api/auth/login` | Authenticate user and receive JWT session token |
| `GET` | `/api/auth/me` | Fetch currently authenticated user profile |
| `GET` | `/api/songs` | List songs with filtering (genre, era, releaseYear, pagination) |
| `GET` | `/api/songs/:id` | Get detailed track metadata and authorized playback modes |
| `POST` | `/api/songs/:id/play` | Register play count event |
| `GET` | `/api/songs/unified-search` | Multi-field search across titles, artists, and albums |
| `GET` | `/api/playlists` | List public playlists |
| `POST` | `/api/playlists` | Create a user playlist (requires authentication) |
| `POST` | `/api/favourites/:songId` | Toggle song in user's liked library |
| `GET` | `/api/admin/metrics` | Retrieve platform and catalogue health metrics (Admin only) |

---

## Music Sources & Attribution

SONIQ integrates and respects several music providers:
- **YouTube:** Official artist and record label partner channels via the official YouTube IFrame Embed API. All playback adheres to YouTube Terms of Service.
- **Jamendo:** Independent, Creative Commons-licensed music via Jamendo API v3.0.
- **Direct Artists:** Independent artist submissions with verified licensing attribution.

---

## Licensing & Legal Compliance

SONIQ is developed for educational, demonstration, and authorized streaming research purposes.
- No commercial sound recordings are hosted on or distributed from this repository.
- Mode 1 playback uses official, unaltered third-party embed players with original advertising and royalty routing intact.
- Mode 2 playback strictly enforces fail-closed checks for non-cleared catalogue items.
- Song metadata remains classified under `PENDING_LABEL_CLEARANCE` until explicit bilateral distribution rights are cleared.

---

## Contributing

Contributions to SONIQ are welcome! Please ensure:
1. All changes maintain clean separation of frontend state and backend playback authorization.
2. No credentials, tokens, or local database dumps are committed.
3. Code compiles with `npm run build` and passes local regression suites (`npm run test:local` where applicable).
4. Pull requests describe the problem, architecture impact, and verification evidence.

---

## License

This project is licensed under the [MIT License](LICENSE).
