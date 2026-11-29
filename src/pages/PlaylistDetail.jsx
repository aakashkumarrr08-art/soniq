import React from 'react';
import { useParams } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { PLAYLISTS } from '../data/mockData';
import { HeroHeader } from '../components/common/HeroHeader';
import { TrackRow } from '../components/common/TrackRow';

export const PlaylistDetail = () => {
  const { id } = useParams();

  const customPlaylists = (() => {
    try {
      const saved = localStorage.getItem("vasufy_custom_playlists");
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  })();
  const allPlaylists = [...customPlaylists, ...PLAYLISTS];
  const playlist = allPlaylists.find(p => p.id === id) || PLAYLISTS[0];

  return (
    <div className="animate-in fade-in duration-300">
      <HeroHeader
        type="PUBLIC PLAYLIST"
        title={playlist.title}
        description={playlist.description}
        coverImage={playlist.coverImage}
        creatorName={playlist.owner}
        stats={`${playlist.tracks.length} songs • ${playlist.totalDuration}`}
        gradientColor={playlist.gradientColor || "from-emerald-950 to-vasufy-bg"}
        tracks={playlist.tracks}
      />

      <div className="p-4 sm:p-6 md:p-8 space-y-6">
        {/* Table Column Header (aligned to TrackRow columns) */}
        <div className="grid grid-cols-[28px_1fr_75px] sm:grid-cols-[40px_1fr_1fr_90px] px-2.5 sm:px-4 py-2 border-b border-vasufy-border/40 text-[11px] sm:text-xs font-mono font-bold text-vasufy-muted uppercase tracking-wider">
          <span>#</span>
          <span>Title</span>
          <span className="hidden sm:block">Album</span>
          <span className="flex justify-end pr-2"><Clock className="w-4 h-4" /></span>
        </div>

        {/* Track Rows */}
        <div className="space-y-1">
          {playlist.tracks.map((track, i) => (
            <TrackRow 
              key={track.id} 
              track={track} 
              index={i} 
              playlistContext={playlist.tracks} 
            />
          ))}
        </div>
      </div>
    </div>
  );
};
