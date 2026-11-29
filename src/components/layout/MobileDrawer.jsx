import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  X, 
  Home, 
  Search, 
  Compass, 
  Library, 
  Heart, 
  Disc3, 
  Mic2, 
  Radio, 
  Sparkles, 
  LogIn, 
  LogOut, 
  User,
  ShieldCheck 
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePlayer } from '../../context/PlayerContext';
import { TRACKS } from '../../data/mockData';

export const MobileDrawer = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { isLiked } = usePlayer();

  if (!isOpen) return null;

  const likedCount = TRACKS.filter(t => isLiked(t.id)).length;

  const navClass = ({ isActive }) =>
    `flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-vasufy-cardHover text-vasufy-primary'
        : 'text-vasufy-subdued hover:text-white hover:bg-vasufy-card/60'
    }`;

  const handleNav = (path) => {
    navigate(path);
    onClose();
  };

  return (
    <>
      {/* Semi-transparent Backdrop */}
      <div
        onClick={onClose}
        className="md:hidden fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] animate-in fade-in duration-200"
      />

      {/* Slide-out Drawer from Left */}
      <aside className="md:hidden fixed inset-y-0 left-0 w-72 max-w-[80vw] bg-vasufy-surface border-r border-vasufy-border/80 shadow-2xl z-[65] flex flex-col justify-between select-none animate-in slide-in-from-left duration-250">
        <div>
          {/* Header Brand + Close Button */}
          <div className="flex items-center justify-between p-4 border-b border-vasufy-border/60">
            <div 
              onClick={() => handleNav('/')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 via-cyan-500 to-indigo-600 p-0.5 shadow-sm">
                <div className="w-full h-full bg-vasufy-surface rounded-[6px] flex items-center justify-center">
                  <img src="/logo.svg" alt="SONIQ" className="w-5 h-5" />
                </div>
              </div>
              <span className="font-display font-black text-base tracking-tight text-white flex items-center gap-1.5">
                SONIQ
                <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  PRO
                </span>
              </span>
            </div>

            <button
              onClick={onClose}
              title="Close Menu"
              className="w-10 h-10 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User Auth Card */}
          <div className="p-3 border-b border-vasufy-border/50">
            {isAuthenticated && user ? (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-vasufy-card border border-vasufy-border/60">
                <img
                  src={user.avatar}
                  alt={user.username}
                  className="w-9 h-9 rounded-full object-cover shrink-0 border border-emerald-500/40"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">{user.username}</p>
                  <p className="text-[11px] text-vasufy-subdued truncate">{user.email}</p>
                </div>
                <button
                  onClick={() => {
                    logout();
                    onClose();
                  }}
                  title="Log Out"
                  className="p-1.5 rounded-lg text-rose-400 hover:bg-vasufy-cardHover"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleNav('/login')}
                  className="w-full py-2.5 rounded-xl bg-white text-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Log In</span>
                </button>
                <button
                  onClick={() => handleNav('/signup')}
                  className="w-full py-2.5 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover border border-vasufy-border text-white font-bold text-xs transition-colors"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>

          {/* Core Navigation Links */}
          <nav className="p-3 space-y-1">
            <NavLink to="/" end onClick={onClose} className={navClass}>
              <Home className="w-5 h-5" />
              <span>Home</span>
            </NavLink>
            <NavLink to="/search" onClick={onClose} className={navClass}>
              <Search className="w-5 h-5" />
              <span>Search Catalog</span>
            </NavLink>
            <NavLink to="/explore" onClick={onClose} className={navClass}>
              <Compass className="w-5 h-5" />
              <span>Explore New Trends</span>
            </NavLink>
            <NavLink to="/library" onClick={onClose} className={navClass}>
              <Library className="w-5 h-5" />
              <span>Your Library</span>
            </NavLink>
            <NavLink to="/liked-songs" onClick={onClose} className={navClass}>
              <Heart className="w-5 h-5 text-emerald-400" />
              <span className="flex-1">Liked Songs</span>
              <span className="text-[11px] font-mono text-vasufy-muted font-normal">
                {likedCount}
              </span>
            </NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin" onClick={onClose} className={navClass}>
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span className="flex-1">Admin Portal</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">PRO</span>
              </NavLink>
            )}
          </nav>
        </div>

        {/* Footer Info */}
        <div className="p-4 border-t border-vasufy-border/60 text-xs text-vasufy-subdued">
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Streaming Online
            </span>
            <span className="text-[10px] text-vasufy-muted font-mono">v1.0-mobile</span>
          </div>
          <p className="text-[11px] text-vasufy-muted">Music Without Limits</p>
        </div>
      </aside>
    </>
  );
};
