import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PlayerProvider } from './context/PlayerContext';
import { AuthProvider } from './context/AuthContext';
import { AppLayout } from './components/layout/AppLayout';

import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { Explore } from './pages/Explore';
import { ArtistDetail } from './pages/ArtistDetail';
import { AlbumDetail } from './pages/AlbumDetail';
import { PlaylistDetail } from './pages/PlaylistDetail';
import { Library } from './pages/Library';
import { LikedSongs } from './pages/LikedSongs';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';

// Lazy-load heavy admin interface to reduce initial bundle size
const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((module) => ({ default: module.AdminDashboard }))
);

const PageFallback = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-vasufy-subdued gap-3">
    <div className="w-8 h-8 rounded-full border-2 border-emerald-500/30 border-t-emerald-500 animate-spin" />
    <span className="text-xs font-medium tracking-wide">Loading module...</span>
  </div>
);

class LazyErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error, errorInfo) {
    console.error('Lazy loading error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
          <p className="text-sm text-rose-400 font-semibold mb-2">Failed to load this module.</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 text-xs bg-vasufy-card hover:bg-vasufy-cardHover border border-vasufy-border rounded-xl text-white transition-colors"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <PlayerProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<AppLayout />}>
              <Route index element={<Home />} />
              <Route path="search" element={<Search />} />
              <Route path="explore" element={<Explore />} />
              <Route path="artist/:id" element={<ArtistDetail />} />
              <Route path="album/:id" element={<AlbumDetail />} />
              <Route path="playlist/:id" element={<PlaylistDetail />} />
              <Route path="library" element={<Library />} />
              <Route path="liked-songs" element={<LikedSongs />} />
              <Route path="login" element={<Login />} />
              <Route path="signup" element={<Signup />} />
              <Route
                path="admin"
                element={
                  <LazyErrorBoundary>
                    <Suspense fallback={<PageFallback />}>
                      <AdminDashboard />
                    </Suspense>
                  </LazyErrorBoundary>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </PlayerProvider>
    </AuthProvider>
  );
}
