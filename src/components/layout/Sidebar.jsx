import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  Home, 
  Search, 
  Compass, 
  Library, 
  Plus, 
  Heart, 
  ShieldCheck 
} from 'lucide-react';
import { PLAYLISTS, ARTISTS, ALBUMS, TRACKS } from '../../data/mockData';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';

export const Sidebar = () => {
  const navigate = useNavigate();
  const { isLiked } = usePlayer();
  const { user } = useAuth();
  const [filter, setFilter] = useState('all');
  const customPlaylists = (() => {
    try {
      const saved = localStorage.getItem("vasufy_custom_playlists");
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  })();
  const allPlaylists = [...customPlaylists, ...PLAYLISTS]; // 'all' | 'playlists' | 'artists' | 'albums'

  const likedCount = TRACKS.filter(t => isLiked(t.id)).length;

  const navItemClass = ({ isActive }) =>
    `flex items-center gap-4 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
      isActive
        ? 'bg-vasufy-cardHover text-vasufy-primary shadow-sm'
        : 'text-vasufy-subdued hover:text-vasufy-text hover:bg-vasufy-card/50'
    }`;

  return (
    <aside className="w-64 bg-vasufy-surface flex flex-col h-full border-r border-vasufy-border/60 shrink-0 select-none">
      {/* Brand Header */}
      <div 
        onClick={() => navigate('/')}
        className="flex items-center gap-3 px-6 py-5 cursor-pointer group"
      >
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 via-cyan-500 to-indigo-600 p-0.5 shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
          <div className="w-full h-full bg-vasufy-surface rounded-[10px] flex items-center justify-center">
            <img src="/logo.svg" alt="SONIQ Logo" className="w-6 h-6" />
          </div>
        </div>
        <div>
          <h1 className="font-display font-extrabold text-xl tracking-tight text-white group-hover:text-vasufy-primary transition-colors flex items-center gap-1.5">
            SONIQ
            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              PRO
            </span>
          </h1>
          <p className="text-[11px] text-vasufy-subdued font-medium">Music Without Limits</p>
        </div>
      </div>

      {/* Main Navigation Links */}
      <nav className="px-3 space-y-1">
        <NavLink to="/" end className={navItemClass}>
          <Home className="w-5 h-5" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/search" className={navItemClass}>
          <Search className="w-5 h-5" />
          <span>Search</span>
        </NavLink>
        <NavLink to="/explore" className={navItemClass}>
          <Compass className="w-5 h-5" />
          <span>Explore</span>
        </NavLink>
        {user?.role === 'admin' && (
          <NavLink to="/admin" className={navItemClass}>
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span className="flex-1">Admin Portal</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">PRO</span>
          </NavLink>
        )}
      </nav>

      {/* Library Section Header */}
      <div className="mt-6 px-4 flex items-center justify-between text-vasufy-subdued">
        <div 
          onClick={() => navigate('/library')}
          className="flex items-center gap-2 cursor-pointer hover:text-white transition-colors"
        >
          <Library className="w-5 h-5" />
          <span className="text-sm font-bold uppercase tracking-wider">Your Library</span>
        </div>
        <button 
          onClick={() => navigate('/library')}
          title="Create Playlist"
          className="p-1.5 rounded-full hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white transition-all"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Filter Chips */}
      <div className="px-4 py-3 flex gap-1.5 overflow-x-auto no-scrollbar">
        {['all', 'playlists', 'artists', 'albums'].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-all ${
              filter === tab
                ? 'bg-vasufy-primary text-black font-semibold shadow-sm shadow-emerald-500/30'
                : 'bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Library Items Scrollable List */}
      <div className="flex-1 overflow-y-auto px-2 space-y-1 py-1">
        {/* Pinned Liked Songs (shown in all or playlists) */}
        {(filter === 'all' || filter === 'playlists') && (
          <div
            onClick={() => navigate('/liked-songs')}
            className="flex items-center gap-3 p-2 rounded-lg cursor-pointer hover:bg-vasufy-cardHover/70 transition-all group"
          >
            <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center shrink-0 shadow-sm">
              <Heart className="w-5 h-5 text-white fill-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate group-hover:text-vasufy-primary transition-colors">
                Liked Songs
              </p>
              <p className="text-xs text-vasufy-subdued flex items-center gap-1">
                <span className="text-emerald-400 font-medium">Auto-playlist</span> • {likedCount} tracks
              </p>
            </div>
          </div>
        )}

        {/* Filtered Library Content */}
        {(filter === 'all' || filter === 'playlists') &&
          PLAYLISTS.map((pl) => (
            <div
              key={pl.id}
              onClick={() => navigate(`/playlist/${pl.id}`)}
              className="flex items-center gap-3 p-2 rounded-lg cursor-pointer hover:bg-vasufy-cardHover/70 transition-all group"
            >
              <img
                src={pl.coverImage}
                alt={pl.title}
                className="w-11 h-11 rounded-lg object-cover shrink-0 shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate group-hover:text-vasufy-primary transition-colors">
                  {pl.title}
                </p>
                <p className="text-xs text-vasufy-subdued truncate">
                  Playlist • {pl.owner}
                </p>
              </div>
            </div>
          ))}

        {(filter === 'all' || filter === 'artists') &&
          ARTISTS.map((artist) => (
            <div
              key={artist.id}
              onClick={() => navigate(`/artist/${artist.id}`)}
              className="flex items-center gap-3 p-2 rounded-lg cursor-pointer hover:bg-vasufy-cardHover/70 transition-all group"
            >
              <img
                src={artist.image}
                alt={artist.name}
                className="w-11 h-11 rounded-full object-cover shrink-0 shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate group-hover:text-vasufy-primary transition-colors">
                  {artist.name}
                </p>
                <p className="text-xs text-vasufy-subdued truncate">
                  Artist • {artist.monthlyListeners} listeners
                </p>
              </div>
            </div>
          ))}

        {(filter === 'all' || filter === 'albums') &&
          ALBUMS.map((album) => (
            <div
              key={album.id}
              onClick={() => navigate(`/album/${album.id}`)}
              className="flex items-center gap-3 p-2 rounded-lg cursor-pointer hover:bg-vasufy-cardHover/70 transition-all group"
            >
              <img
                src={album.coverImage}
                alt={album.title}
                className="w-11 h-11 rounded-lg object-cover shrink-0 shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate group-hover:text-vasufy-primary transition-colors">
                  {album.title}
                </p>
                <p className="text-xs text-vasufy-subdued truncate">
                  Album • {album.artist}
                </p>
              </div>
            </div>
          ))}
      </div>

      {/* Live Badge Footer */}
      <div className="p-4 border-t border-vasufy-border/40 text-xs text-vasufy-subdued flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          Streaming Engine Active
        </span>
        <span className="text-[10px] text-vasufy-muted font-mono">v1.0-web</span>
      </div>
    </aside>
  );
};
