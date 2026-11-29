import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  Menu,
  ChevronLeft, 
  ChevronRight, 
  Search, 
  Sparkles, 
  User, 
  LogOut, 
  LogIn,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const Topbar = ({ onOpenDrawer }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);

  // Sync searchQuery with URL query parameter
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q');
    if (q !== null) {
      setSearchQuery(q);
    } else if (location.pathname !== '/search') {
      setSearchQuery('');
    }
  }, [location.pathname, location.search]);

  // Handle outside click to close profile menu
  useEffect(() => {
    const handleDocumentClick = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setShowProfileMenu(false);
    };

    if (showProfileMenu) {
      document.addEventListener('mousedown', handleDocumentClick);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleDocumentClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showProfileMenu]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/search');
    }
  };

  return (
    <header className="h-16 bg-vasufy-surface/80 backdrop-blur-md border-b border-vasufy-border/50 px-3 sm:px-6 flex items-center justify-between sticky top-0 z-30 select-none">
      {/* Left: Mobile Drawer Trigger + Brand Logo + History Nav Arrows + Global Search Bar */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 max-w-xl min-w-0">
        {/* Mobile Hamburger Drawer Trigger (touch-friendly 44px area) */}
        <button
          onClick={onOpenDrawer}
          title="Open Menu"
          className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover active:scale-95 transition-all shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Mobile Brand Emblem */}
        <div 
          onClick={() => navigate('/')} 
          className="flex md:hidden items-center gap-1.5 cursor-pointer shrink-0 mr-1"
        >
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 via-cyan-500 to-indigo-600 p-0.5 shadow-sm">
            <div className="w-full h-full bg-vasufy-surface rounded-[5px] flex items-center justify-center">
              <img src="/logo.svg" alt="SONIQ" className="w-4 h-4" />
            </div>
          </div>
          <span className="font-display font-black text-sm tracking-tight text-white">SONIQ</span>
        </div>

        {/* History Navigation Arrows (hidden on mobile <sm, visible on sm+) */}
        <div className="hidden sm:flex items-center gap-1 shrink-0">
          <button
            onClick={() => navigate(-1)}
            title="Go back"
            className="w-8 h-8 rounded-full bg-vasufy-card hover:bg-vasufy-cardHover flex items-center justify-center text-vasufy-subdued hover:text-white transition-all shadow-sm"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <button
            onClick={() => navigate(1)}
            title="Go forward"
            className="w-8 h-8 rounded-full bg-vasufy-card hover:bg-vasufy-cardHover flex items-center justify-center text-vasufy-subdued hover:text-white transition-all shadow-sm"
          >
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Global Search Pill Bar (desktop and tablet) */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 hidden sm:block">
          <Search className="w-4 h-4 text-vasufy-subdued absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search songs, artists, albums, or genres..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-vasufy-input text-white text-sm pl-10 pr-4 py-2 rounded-full border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none focus:ring-1 focus:ring-vasufy-primary/50 transition-all placeholder:text-vasufy-muted"
          />
        </form>
      </div>

      {/* Right: User Authentication / Profile CTAs */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          onClick={() => navigate('/explore')}
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-vasufy-text bg-vasufy-card hover:bg-vasufy-cardHover border border-vasufy-border transition-all"
        >
          <Sparkles className="w-3.5 h-3.5 text-vasufy-primary" />
          <span>Explore Trends</span>
        </button>

        {isAuthenticated && user ? (
          <div className="relative" ref={profileMenuRef}>
            <button
              onClick={() => setShowProfileMenu(prev => !prev)}
              className="flex items-center gap-2 p-1 rounded-full bg-vasufy-card hover:bg-vasufy-cardHover border border-vasufy-border/70 transition-all active:scale-95"
            >
              <img
                src={user.avatar}
                alt={user.username}
                className="w-7 h-7 rounded-full object-cover"
              />
              <span className="text-xs font-semibold text-white pr-2 hidden md:inline">
                {user.username}
              </span>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-vasufy-card border border-vasufy-border rounded-xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-4 py-2 border-b border-vasufy-border/60">
                  <p className="text-xs font-bold text-white truncate">{user.username}</p>
                  <p className="text-[11px] text-vasufy-subdued truncate">{user.email}</p>
                </div>
                {user.role === 'admin' && (
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate('/admin');
                    }}
                    className="w-full text-left px-4 py-2.5 text-xs text-emerald-400 hover:bg-vasufy-cardHover transition-colors flex items-center gap-2 font-semibold"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Admin Portal
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/library');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs text-vasufy-text hover:bg-vasufy-cardHover transition-colors flex items-center gap-2"
                >
                  <User className="w-3.5 h-3.5 text-vasufy-subdued" />
                  Your Library
                </button>
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    logout();
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs text-rose-400 hover:bg-vasufy-cardHover transition-colors flex items-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Log Out
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => navigate('/signup')}
              className="text-xs font-bold text-vasufy-subdued hover:text-white px-2 sm:px-3 py-2 transition-colors hidden xs:block"
            >
              Sign Up
            </button>
            <button
              onClick={() => navigate('/login')}
              className="flex items-center gap-1.5 bg-white text-black hover:bg-neutral-200 text-xs font-bold px-3.5 sm:px-4 py-2 rounded-full shadow-md active:scale-95 transition-transform"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Log In</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
