import React from 'react';
import { Heart, Clock } from 'lucide-react';
import { TRACKS } from '../data/mockData';
import { HeroHeader } from '../components/common/HeroHeader';
import { TrackRow } from '../components/common/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';

export const LikedSongs = () => {
  const { isLiked } = usePlayer();
  const { user } = useAuth();

  const likedTracks = TRACKS.filter(track => isLiked(track.id));

  return (
    <div className="animate-in fade-in duration-300">
      <HeroHeader
        type="AUTO PLAYLIST"
        title="Liked Songs"
        description="Your personal collection of favorite tracks, synchronized automatically."
        coverImage="https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=600&q=80"
        creatorName={user ? user.username : "SONIQ Listener"}
        stats={`${likedTracks.length} songs`}
        gradientColor="from-purple-900 to-vasufy-bg"
        tracks={likedTracks}
      />

      <div className="p-4 sm:p-6 md:p-8 space-y-6">
        {likedTracks.length === 0 ? (
          <div className="text-center py-16 sm:py-20 bg-vasufy-card/30 rounded-2xl border border-vasufy-border/40 px-4">
            <Heart className="w-12 h-12 text-vasufy-muted mx-auto mb-3" />
            <h3 className="text-lg font-bold text-white">Songs you like will appear here</h3>
            <p className="text-xs text-vasufy-subdued mt-1">
              Save songs by tapping the heart icon anywhere on SONIQ.
            </p>
          </div>
        ) : (
          <>
            {/* Table Column Header (aligned to TrackRow columns) */}
            <div className="grid grid-cols-[28px_1fr_75px] sm:grid-cols-[40px_1fr_1fr_90px] px-2.5 sm:px-4 py-2 border-b border-vasufy-border/40 text-[11px] sm:text-xs font-mono font-bold text-vasufy-muted uppercase tracking-wider">
              <span>#</span>
              <span>Title</span>
              <span className="hidden sm:block">Album</span>
              <span className="flex justify-end pr-2"><Clock className="w-4 h-4" /></span>
            </div>

            {/* Track Rows */}
            <div className="space-y-1">
              {likedTracks.map((track, i) => (
                <TrackRow 
                  key={track.id} 
                  track={track} 
                  index={i} 
                  playlistContext={likedTracks} 
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
