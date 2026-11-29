import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Library as LibraryIcon, 
  Plus, 
  Heart, 
  Play, 
  Pause,
  X 
} from 'lucide-react';
import { PLAYLISTS, ARTISTS, ALBUMS, TRACKS } from '../data/mockData';
import { playlistsAPI } from '../services/api';
import { MusicCard } from '../components/common/MusicCard';
import { ArtistCard } from '../components/common/ArtistCard';
import { usePlayer } from '../context/PlayerContext';

export const Library = () => {
  const navigate = useNavigate();
  const { currentTrack, isPlaying, playTrack, togglePlay, isLiked } = usePlayer();
  const [filter, setFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [customPlaylists, setCustomPlaylists] = useState(() => {
    try {
      const saved = localStorage.getItem("vasufy_custom_playlists");
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const likedTracks = TRACKS.filter(t => isLiked(t.id));
  const likedCount = likedTracks.length;
  const isLikedPlaying = likedTracks.some(t => t.id === currentTrack?.id) && isPlaying;

  const handlePlayLiked = (e) => {
    e.stopPropagation();
    if (likedTracks.length === 0) return;
    if (isLikedPlaying) {
      togglePlay();
    } else {
      playTrack(likedTracks[0], likedTracks);
    }
  };

  const handleCreatePlaylist = (e) => {
    e.preventDefault();
    if (!newPlaylistTitle.trim()) return;
    const created = {
      id: `custom-pl-${Date.now()}`,
      title: newPlaylistTitle.trim(),
      description: "Custom user-created playlist on SONIQ",
      coverImage: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80",
      owner: "You",
      tracksCount: 0,
      totalDuration: "0 min",
      tracks: []
    };
    setCustomPlaylists(prev => {
      const updated = [created, ...prev];
      try {
        localStorage.setItem("vasufy_custom_playlists", JSON.stringify(updated));
      } catch (err) {}
      return updated;
    });
    setNewPlaylistTitle('');
    playlistsAPI.create({ title: created.title, description: created.description, coverImage: created.coverImage }).catch(() => {});
    setShowCreateModal(false);
  };

  const allPlaylists = [...customPlaylists, ...PLAYLISTS];

  const totalFilteredCount = 
    (filter === 'all' ? (1 + allPlaylists.length + ALBUMS.length + ARTISTS.length) :
     filter === 'playlists' ? (1 + allPlaylists.length) :
     filter === 'artists' ? ARTISTS.length :
     filter === 'albums' ? ALBUMS.length : 0);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8 animate-in fade-in duration-300 select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="font-display font-black text-2xl sm:text-3xl md:text-4xl text-white tracking-tight flex items-center gap-2.5 sm:gap-3">
            <LibraryIcon className="w-7 h-7 sm:w-8 sm:h-8 text-vasufy-primary shrink-0" />
            Your Music Library
          </h1>
          <p className="text-[11px] sm:text-xs text-vasufy-subdued mt-1">Playlists, saved albums, and followed artists</p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 bg-vasufy-card hover:bg-vasufy-cardHover border border-vasufy-border/80 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-sm hover:scale-105 active:scale-95 transition-all self-start sm:self-auto min-h-[40px]"
        >
          <Plus className="w-4 h-4 text-vasufy-primary" />
          <span>New Playlist</span>
        </button>
      </div>

      {/* Filter Tabs (smooth horizontal swipe with negative margin bleeding) */}
      <div className="flex gap-2 border-b border-vasufy-border/40 pb-3 overflow-x-auto overscroll-x-contain no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-1.5 touch-pan-x">
        {['all', 'playlists', 'artists', 'albums'].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold capitalize transition-all shrink-0 active:scale-95 flex items-center whitespace-nowrap ${
              filter === tab
                ? 'bg-vasufy-primary text-black font-bold shadow-md shadow-emerald-500/20'
                : 'bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white border border-vasufy-border/50'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Empty State when no items match */}
      {totalFilteredCount === 0 ? (
        <div className="text-center py-16 sm:py-20 bg-vasufy-card/30 rounded-2xl border border-vasufy-border/40 px-4">
          <LibraryIcon className="w-12 h-12 text-vasufy-muted mx-auto mb-3" />
          <h3 className="text-lg font-bold text-white">No items found in {filter}</h3>
          <p className="text-xs text-vasufy-subdued mt-1">Explore and save music to fill your collection.</p>
        </div>
      ) : (
        /* Library Grid View */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {/* Pinned Liked Songs Card */}
          {(filter === 'all' || filter === 'playlists') && (
            <div
              onClick={() => navigate('/liked-songs')}
              className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-indigo-700 via-purple-700 to-pink-600 col-span-2 sm:col-span-2 flex flex-col justify-between cursor-pointer hover:scale-[1.01] active:scale-[0.99] transition-all shadow-lg group relative overflow-hidden"
            >
              <div>
                <Heart className="w-7 h-7 sm:w-8 sm:h-8 text-white fill-white mb-3 sm:mb-4" />
                <h3 className="font-display font-black text-xl sm:text-2xl text-white">Liked Songs</h3>
                <p className="text-xs text-white/80 mt-1 font-medium">Auto-synced favorites collection</p>
              </div>
              <div className="mt-6 sm:mt-8 flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-white/90">{likedCount} tracks saved</span>
                <button
                  onClick={handlePlayLiked}
                  title={isLikedPlaying ? "Pause Liked Songs" : "Play Liked Songs"}
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white text-black flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  {isLikedPlaying ? (
                    <Pause className="w-5 h-5 fill-black text-black" />
                  ) : (
                    <Play className="w-5 h-5 fill-black text-black ml-0.5" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Playlists */}
          {(filter === 'all' || filter === 'playlists') &&
            allPlaylists.map(playlist => (
              <MusicCard key={playlist.id} item={playlist} type="playlist" />
            ))}

          {/* Albums */}
          {(filter === 'all' || filter === 'albums') &&
            ALBUMS.map(album => (
              <MusicCard key={album.id} item={album} type="album" />
            ))}

          {/* Artists */}
          {(filter === 'all' || filter === 'artists') &&
            ARTISTS.map(artist => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
        </div>
      )}

      {/* Create Playlist Modal Dialog */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-vasufy-surface border border-vasufy-border/80 rounded-2xl p-5 sm:p-6 shadow-2xl relative animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-vasufy-primary" />
                Create New Playlist
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePlaylist} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-vasufy-subdued uppercase tracking-wider mb-1.5">
                  Playlist Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Late Night Vibes"
                  value={newPlaylistTitle}
                  onChange={(e) => setNewPlaylistTitle(e.target.value)}
                  autoFocus
                  className="w-full bg-vasufy-input text-white text-base px-4 py-3 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none focus:ring-1 focus:ring-vasufy-primary transition-all placeholder:text-vasufy-muted"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 min-h-[40px] text-xs font-bold text-vasufy-subdued hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newPlaylistTitle.trim()}
                  className="px-5 py-2.5 min-h-[40px] rounded-full bg-vasufy-primary hover:bg-emerald-400 text-black text-xs font-bold transition-all disabled:opacity-50 active:scale-95"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
