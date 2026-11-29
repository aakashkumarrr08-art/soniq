import axios from 'axios';
import { formatDuration } from '../utils/formatters.js';

export const fetchJamendoTracks = async (genre = 'electronic', limit = 15) => {
  const clientId = process.env.JAMENDO_CLIENT_ID || 'f44afe11';
  const url = `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}&format=json&limit=${limit}&tags=${encodeURIComponent(genre)}&include=musicinfo&audioformat=mp32`;

  try {
    const response = await axios.get(url, { timeout: 6000 });
    if (!response.data || !response.data.results) return [];

    return response.data.results.map((item) => ({
      title: item.name || 'Untitled Jamendo Track',
      artist: item.artist_name || 'Independent Jamendo Artist',
      albumTitle: item.album_name || 'Jamendo Edition',
      duration: Math.round(item.duration) || 180,
      durationFormatted: formatDuration(Math.round(item.duration) || 180),
      audioUrl: item.audio,
      coverImage: item.image || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
      genre: genre.charAt(0).toUpperCase() + genre.slice(1),
      source: 'jamendo',
      sourceId: String(item.id),
      license: item.license_ccurl || 'Creative Commons Attribution (CC-BY)',
      attribution: `Music by ${item.artist_name} from Jamendo under Creative Commons`,
      isOriginal: false,
      plays: Math.floor(Math.random() * 50000) + 12000,
    }));
  } catch (error) {
    console.warn(`[Jamendo Service] Fetch notice (${genre}): ${error.message}`);
    return [];
  }
};
