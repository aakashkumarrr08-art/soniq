import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { User } from '../models/User.js';
import { Artist } from '../models/Artist.js';
import { Album } from '../models/Album.js';
import { Song } from '../models/Song.js';
import { Playlist } from '../models/Playlist.js';
import { fetchJamendoTracks } from './jamendoService.js';
import { formatDuration } from '../utils/formatters.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

export const seedDatabase = async () => {
  try {
    console.log('[Seed Service] Checking database seed status...');

    // 1. Demo User Seeding (Skipped for Security)
    // In accordance with public repository security standards, demo users requiring passwords
    // are skipped entirely to avoid hardcoded, default, or auto-generated credentials.
    // Users should be created through standard application registration (/api/auth/register).
    console.log('  ℹ Skipping demo user creation (hardcoded passwords removed for security)');
    const adminUser = await User.findOne({ role: 'admin' });

    // 2. Seed Artists
    const defaultArtists = [
      {
        name: 'Aria Vance',
        monthlyListeners: 4821390,
        verified: true,
        bio: 'Pioneering atmospheric indie-pop melodies with evocative synth soundscapes. Based in Montreal.',
        image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
        headerImage: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1400&q=80',
        genres: ['Pop', 'Indie', 'Synthpop'],
      },
      {
        name: 'Kaelen Drake',
        monthlyListeners: 6192400,
        verified: true,
        bio: 'Multi-instrumentalist and neo-soul producer blending nocturnal rhythms with crisp melodic basslines.',
        image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
        headerImage: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1400&q=80',
        genres: ['R&B', 'Neo-Soul'],
      },
      {
        name: 'Neon Horizon',
        monthlyListeners: 3405120,
        verified: true,
        bio: 'Cyberpunk retro-wave duo crafting cinematic synthesizer drives inspired by Tokyo after midnight.',
        image: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
        headerImage: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1400&q=80',
        genres: ['Electronic', 'Synthwave', 'Cyberpunk'],
      },
      {
        name: 'Sora Takahashi',
        monthlyListeners: 2789500,
        verified: true,
        bio: 'Tokyo-born ambient beatsmith fusing traditional Japanese acoustic instruments with warm tape hiss.',
        image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
        headerImage: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=1400&q=80',
        genres: ['Lo-Fi', 'Ambient', 'Chillhop'],
      },
      {
        name: 'The Midnight Echoes',
        monthlyListeners: 5110800,
        verified: true,
        bio: 'Alt-rock powerhouse delivering driving rhythm guitars, anthemic choruses and raw vocal grit.',
        image: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=600&q=80',
        headerImage: 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?auto=format&fit=crop&w=1400&q=80',
        genres: ['Rock', 'Indie Rock', 'Alternative'],
      },
    ];

    const artistMap = {};
    for (const art of defaultArtists) {
      let existing = await Artist.findOne({ name: art.name });
      if (!existing) {
        existing = await Artist.create(art);
      }
      artistMap[art.name] = existing;
    }
    console.log(`  ✓ Synced ${Object.keys(artistMap).length} catalog artists`);

    // 3. Seed Albums
    const defaultAlbums = [
      {
        title: 'Cyber City Nights',
        artist: 'Neon Horizon',
        artistId: artistMap['Neon Horizon']?._id,
        coverImage: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=600&q=80',
        genre: 'Electronic',
        releaseDate: new Date('2026-03-15'),
      },
      {
        title: 'Afterglow Dreams',
        artist: 'Aria Vance',
        artistId: artistMap['Aria Vance']?._id,
        coverImage: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
        genre: 'Pop',
        releaseDate: new Date('2026-01-20'),
      },
      {
        title: 'Shinjuku Drift',
        artist: 'Sora Takahashi',
        artistId: artistMap['Sora Takahashi']?._id,
        coverImage: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=600&q=80',
        genre: 'Lo-Fi',
        releaseDate: new Date('2025-11-10'),
      },
      {
        title: 'Velvet Midnight',
        artist: 'Kaelen Drake',
        artistId: artistMap['Kaelen Drake']?._id,
        coverImage: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80',
        genre: 'R&B',
        releaseDate: new Date('2025-08-05'),
      },
    ];

    const albumMap = {};
    for (const alb of defaultAlbums) {
      let existing = await Album.findOne({ title: alb.title, artist: alb.artist });
      if (!existing) {
        existing = await Album.create(alb);
      }
      albumMap[alb.title] = existing;
    }
    console.log(`  ✓ Synced ${Object.keys(albumMap).length} catalog albums`);

    // 4. Seed Songs
    const defaultSongs = [
      {
        title: 'Midnight Mirage',
        artist: 'Neon Horizon',
        artistId: artistMap['Neon Horizon']?._id,
        album: albumMap['Cyber City Nights']?._id,
        albumTitle: 'Cyber City Nights',
        duration: 184,
        durationFormatted: '3:04',
        coverImage: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=600&q=80',
        audioUrl: 'https://raw.githubusercontent.com/rafaelreis-hotmart/Audio-Sample-files/master/sample.mp3',
        genre: 'Electronic',
        plays: 1248930,
        likesCount: 1420,
        source: 'original',
        license: 'Creative Commons CC-BY-NC 4.0',
        lyrics: 'Neon reflections on wet asphalt\nSpeeding past the shadows of the past\nA pulse in the wires, electric and cold\nChasing a story that never was told...',
      },
      {
        title: 'Golden Hour Glow',
        artist: 'Aria Vance',
        artistId: artistMap['Aria Vance']?._id,
        album: albumMap['Afterglow Dreams']?._id,
        albumTitle: 'Afterglow Dreams',
        duration: 198,
        durationFormatted: '3:18',
        coverImage: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
        audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
        genre: 'Pop',
        plays: 3892100,
        likesCount: 5210,
        source: 'original',
        license: 'Creative Commons CC-BY-NC 4.0',
        lyrics: 'Sunlight dipping below the sea\nJust you, the ocean breeze, and me\nWarm amber horizons fading away\nWish we could freeze this very day...',
      },
      {
        title: 'Raindrops on Shinjuku',
        artist: 'Sora Takahashi',
        artistId: artistMap['Sora Takahashi']?._id,
        album: albumMap['Shinjuku Drift']?._id,
        albumTitle: 'Shinjuku Drift',
        duration: 142,
        durationFormatted: '2:22',
        coverImage: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=600&q=80',
        audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
        genre: 'Lo-Fi',
        plays: 914200,
        likesCount: 890,
        source: 'original',
        license: 'Creative Commons CC-BY-NC 4.0',
        lyrics: 'Gentle drops against the glass\nWatching midnight headlights pass\nCoffee steam and distant trains\nWashing out yesterday’s pains...',
      },
      {
        title: 'Electric Velvet',
        artist: 'Kaelen Drake',
        artistId: artistMap['Kaelen Drake']?._id,
        album: albumMap['Velvet Midnight']?._id,
        albumTitle: 'Velvet Midnight',
        duration: 216,
        durationFormatted: '3:36',
        coverImage: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80',
        audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
        genre: 'R&B',
        plays: 2415600,
        likesCount: 3120,
        source: 'original',
        license: 'Creative Commons CC-BY-NC 4.0',
        lyrics: 'Silky shadows on the floor\nWhispers by the closed door\nHeartbeats syncing to the bass\nLost completely in this space...',
      },
      {
        title: 'Rebel Horizon',
        artist: 'The Midnight Echoes',
        artistId: artistMap['The Midnight Echoes']?._id,
        albumTitle: 'Echoes of the Night',
        duration: 232,
        durationFormatted: '3:52',
        coverImage: 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?auto=format&fit=crop&w=600&q=80',
        audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
        genre: 'Rock',
        plays: 1840200,
        likesCount: 2200,
        source: 'original',
        license: 'Creative Commons CC-BY-NC 4.0',
        lyrics: 'Break the chain, take the wheel\nTell me what you really feel\nWe were born to run the night\nSetting every spark alight...',
      },
    ];

    const seededSongs = [];
    for (const s of defaultSongs) {
      let existing = await Song.findOne({ title: s.title, artist: s.artist });
      if (!existing) {
        existing = await Song.create(s);
      }
      seededSongs.push(existing);
    }

    // Try fetching Jamendo CC music if we have fewer than 15 songs in catalog
    const totalSongsCount = await Song.countDocuments();
    if (totalSongsCount < 12) {
      console.log('  [Jamendo] Fetching legal CC discovery songs to populate catalog...');
      const jamendoTracks = await fetchJamendoTracks('electronic', 8);
      for (const jt of jamendoTracks) {
        const exists = await Song.findOne({ title: jt.title, artist: jt.artist });
        if (!exists) {
          const created = await Song.create(jt);
          seededSongs.push(created);
        }
      }
    }
    console.log(`  ✓ Synced ${seededSongs.length} initial catalog tracks`);

    // 5. Seed Official Curated Playlists
    // Strictly require an existing administrator (role: 'admin') as creator.
    // Ordinary users must never be automatically assigned ownership of official platform playlists.
    if (!adminUser) {
      console.log('  ℹ Skipping official curated playlist seeding: No administrator account (role: admin) found.');
    } else {
      const defaultPlaylists = [
        {
          title: 'VASUFY Pulse – Top 2026',
          description: 'The definitive sound of right now. High-energy electronic, synthwave, and neo-soul.',
          creator: adminUser._id,
          creatorName: 'VASUFY Official',
          coverImage: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
          songs: seededSongs.slice(0, 4).map(s => s._id),
          isPublic: true,
          followersCount: 14280,
        },
        {
          title: 'Cyberpunk Drive',
          description: 'Atmospheric analog synthesizers, neon basslines, and midnight highway vibes.',
          creator: adminUser._id,
          creatorName: 'VASUFY Official',
          coverImage: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=600&q=80',
          songs: seededSongs.filter(s => s.genre === 'Electronic').map(s => s._id),
          isPublic: true,
          followersCount: 9840,
        },
        {
          title: 'Lo-Fi Chill & Focus',
          description: 'Subtle tape hiss, mellow keys, and soothing beats to study, code, and unwind.',
          creator: adminUser._id,
          creatorName: 'VASUFY Official',
          coverImage: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=600&q=80',
          songs: seededSongs.filter(s => s.genre === 'Lo-Fi').map(s => s._id),
          isPublic: true,
          followersCount: 18450,
        },
      ];

      for (const p of defaultPlaylists) {
        const existing = await Playlist.findOne({ title: p.title });
        if (!existing) {
          await Playlist.create(p);
        }
      }
      console.log(`  ✓ Synced ${defaultPlaylists.length} official curated playlists`);
    }

    console.log('[Seed Service] Seed operations completed successfully.');
    return { success: true };
  } catch (error) {
    console.error(`[Seed Service Error] ${error.message}`);
    return { success: false, error: error.message };
  }
};

// If run directly: node services/seedService.js
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/vasufy';
  mongoose.connect(mongoUri).then(async () => {
    await seedDatabase();
    process.exit(0);
  }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
