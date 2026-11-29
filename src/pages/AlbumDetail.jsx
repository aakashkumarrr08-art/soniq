import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, Loader2 } from 'lucide-react';
import { ALBUMS, TRACKS } from '../data/mockData';
import { HeroHeader } from '../components/common/HeroHeader';
import { TrackRow } from '../components/common/TrackRow';
import { albumsAPI } from '../services/api';

export const AlbumDetail = () => {
  const { id } = useParams();

  const [album, setAlbum] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadAlbum() {
      setLoading(true);
      try {
        const res = await albumsAPI.getById(id);
        if (isMounted && res?.data?.album) {
          setAlbum(res.data.album);
          setTracks(res.data.tracks || []);
          setLoading(false);
          return;
        }
      } catch (err) {
        console.warn('Album API fetch error, falling back:', err.message);
      }

      if (isMounted) {
        const fallback = ALBUMS.find(a => a.id === id) || ALBUMS[0];
        setAlbum(fallback);
        setTracks(fallback.tracks || TRACKS.slice(0, 4));
        setLoading(false);
      }
    }

    loadAlbum();
    return () => { isMounted = false; };
  }, [id]);

  if (loading || !album) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-vasufy-subdued gap-3">
        <Loader2 className="w-8 h-8 text-vasufy-primary animate-spin" />
        <p className="text-sm">Loading album tracks...</p>
      </div>
    );
  }

  const releaseYear = album.releaseDate ? new Date(album.releaseDate).getFullYear() : (album.year || '2026');

  return (
    <div className="animate-in fade-in duration-300">
      <HeroHeader
        type="ALBUM"
        title={album.title}
        coverImage={album.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80'}
        creatorName={album.artist}
        stats={`${releaseYear} • ${tracks.length} song${tracks.length === 1 ? '' : 's'}${album.genre ? ` • ${album.genre}` : ''}`}
        gradientColor={album.gradientColor || "from-cyan-950 to-vasufy-bg"}
        tracks={tracks}
      />

      <div className="p-4 sm:p-6 md:p-8 space-y-6">
        {/* Table Column Header */}
        <div className="grid grid-cols-[28px_1fr_75px] sm:grid-cols-[40px_1fr_1fr_90px] px-2.5 sm:px-4 py-2 border-b border-vasufy-border/40 text-[11px] font-mono font-medium text-vasufy-subdued uppercase tracking-wider select-none">
          <span>#</span>
          <span>Title</span>
          <span className="hidden sm:block">Album</span>
          <span className="text-right flex items-center justify-end gap-1">
            <Clock className="w-3.5 h-3.5" />
          </span>
        </div>

        {/* Tracks List */}
        <div className="space-y-1">
          {tracks.length > 0 ? (
            tracks.map((track, i) => (
              <TrackRow key={track.id || track._id} track={track} index={i} playlistContext={tracks} />
            ))
          ) : (
            <p className="p-8 text-xs text-vasufy-subdued text-center">No tracks currently indexed in this album.</p>
          )}
        </div>
      </div>
    </div>
  );
};
