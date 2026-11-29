import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Flame,
  Radio,
  Award,
  Compass,
  Globe,
  Heart,
  CloudRain,
  Dumbbell,
  Coffee,
  Video,
  History,
  Disc,
  Music
} from 'lucide-react';
import { ALBUMS, PLAYLISTS, ARTISTS } from '../data/mockData';
import { ArtistCard } from '../components/common/ArtistCard';
import { MusicCard } from '../components/common/MusicCard';
import { usePlayer } from '../context/PlayerContext';
import { songsAPI, artistsAPI, albumsAPI, playlistsAPI } from '../services/api';
import { QuickPlayCard } from '../components/discovery/QuickPlayCard';
import { MediaRow } from '../components/discovery/MediaRow';
import { MoodGenreGrid } from '../components/discovery/MoodGenreGrid';
import { DiscoverySkeleton } from '../components/discovery/DiscoverySkeleton';

const CACHE_KEY = 'soniq_discovery_catalog_cache';

export const Home = () => {
  const navigate = useNavigate();
  const { recentlyPlayed } = usePlayer();

  // Primary Discovery State
  const [discovery, setDiscovery] = useState(() => {
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  // Secondary Metadata State
  const [popularArtists, setPopularArtists] = useState(ARTISTS);
  const [featuredAlbums, setFeaturedAlbums] = useState(ALBUMS);
  const [playlists, setPlaylists] = useState(PLAYLISTS);
  const [loading, setLoading] = useState(!discovery);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadCatalogue() {
      try {
        const [discRes, artRes, albRes, plRes] = await Promise.allSettled([
          songsAPI.getDiscovery(),
          artistsAPI.getArtists({ limit: 12 }),
          albumsAPI.getAlbums({ limit: 6 }),
          playlistsAPI.getPlaylists()
        ]);

        if (!isMounted) return;

        if (discRes.status === 'fulfilled' && discRes.value?.data) {
          const data = discRes.value.data;
          setDiscovery(data);
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
          } catch (e) {
            console.warn('[Home] Storage write error:', e.message);
          }
        }

        if (artRes.status === 'fulfilled' && artRes.value?.data?.artists?.length > 0) {
          setPopularArtists(artRes.value.data.artists);
        }

        if (albRes.status === 'fulfilled' && albRes.value?.data?.albums?.length > 0) {
          setFeaturedAlbums(albRes.value.data.albums);
        }

        if (plRes.status === 'fulfilled' && plRes.value?.data?.playlists?.length > 0) {
          setPlaylists(plRes.value.data.playlists);
        }
      } catch (err) {
        console.warn('Discovery catalogue fetch fallback:', err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadCatalogue();
    return () => { isMounted = false; };
  }, []);

  const handleSelectCategory = (query) => {
    navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  if (loading && !discovery) {
    return (
      <div className="p-4 sm:p-6 md:p-8 space-y-8 select-none">
        <DiscoverySkeleton />
      </div>
    );
  }

  // Derive personalized "Made For You" row from recently played or discovery mix
  const madeForYouTracks = (discovery?.recommended || []).slice(0, 10);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-10 animate-in fade-in duration-300 select-none pb-24">
      {/* 1. Header & Spotify-Style 6-Card Quick-Play Grid */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-black text-2xl sm:text-3xl text-white tracking-tight">
            {greeting}
          </h2>
          <span className="text-xs text-vasufy-subdued hidden sm:flex items-center gap-1.5 font-medium">
            <Sparkles className="w-4 h-4 text-[#1ed760]" />
            Personalized Music Stream
          </span>
        </div>

        {/* 6-Card Quick Play Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {(discovery?.quickPlay || []).slice(0, 6).map((track) => (
            <QuickPlayCard
              key={track.id || track._id || track.youtubeVideoId}
              track={track}
              queue={discovery?.quickPlay || []}
            />
          ))}
        </div>
      </section>

      {/* 2. Browse by Mood & Genre Grid */}
      <MoodGenreGrid onSelectCategory={handleSelectCategory} />

      {/* 3. Recently Played (if user has played tracks) */}
      {recentlyPlayed && recentlyPlayed.length > 0 && (
        <MediaRow
          title="Recently Played"
          subtitle="Pick up right where you left off"
          icon={History}
          tracks={recentlyPlayed}
          badge={`${recentlyPlayed.length} tracks`}
        />
      )}

      {/* 4. Trending Songs */}
      <MediaRow
        title="Trending Songs"
        subtitle="The hottest tracks streaming right now on SONIQ"
        icon={Flame}
        tracks={discovery?.trending || []}
        badge="Top Trending"
        onSeeAll={() => handleSelectCategory('trending')}
      />

      {/* 5. Popular Hindi Songs */}
      <MediaRow
        title="Popular Hindi Songs"
        subtitle="Chart-topping Bollywood & Hindi melodies"
        icon={Music}
        tracks={discovery?.hindi || []}
        badge="Hindi"
        onSeeAll={() => handleSelectCategory('hindi')}
      />

      {/* 6. Bollywood Hits */}
      <MediaRow
        title="Bollywood Hits"
        subtitle="Blockbuster soundtrack favorites and modern cinema anthems"
        icon={Sparkles}
        tracks={discovery?.bollywood || []}
        badge="Bollywood"
        onSeeAll={() => handleSelectCategory('bollywood')}
      />

      {/* 7. Arijit Singh Essentials */}
      <MediaRow
        title="Arijit Singh Essentials"
        subtitle="Kesariya, Tum Hi Ho, Apna Bana Le, and all the voice-of-a-generation classics"
        icon={Radio}
        tracks={discovery?.arijit || []}
        badge="Essentials"
        onSeeAll={() => handleSelectCategory('arijit singh')}
      />

      {/* 8. Popular English Songs */}
      <MediaRow
        title="Popular English Songs"
        subtitle="Global mega-hits from Ed Sheeran, The Weeknd, Dua Lipa, and Coldplay"
        icon={Globe}
        tracks={discovery?.english || []}
        badge="English"
        onSeeAll={() => handleSelectCategory('english')}
      />

      {/* 9. Punjabi Hits */}
      <MediaRow
        title="Punjabi Hits"
        subtitle="Bhangra bangers, urban hip-hop, and chart-topping vibes"
        icon={Disc}
        tracks={discovery?.punjabi || []}
        badge="Punjabi"
        onSeeAll={() => handleSelectCategory('punjabi')}
      />

      {/* 10. International Hits */}
      <MediaRow
        title="International Hits"
        subtitle="Worldwide sensation singles dominating global charts"
        icon={Globe}
        tracks={discovery?.international || []}
        badge="Global"
        onSeeAll={() => handleSelectCategory('international')}
      />

      {/* 11. Romantic Songs */}
      <MediaRow
        title="Romantic Songs"
        subtitle="Soul-stirring love songs and sweet acoustic ballads"
        icon={Heart}
        tracks={discovery?.romantic || []}
        badge="Romantic"
        onSeeAll={() => handleSelectCategory('romantic')}
      />

      {/* 12. Sad Songs */}
      <MediaRow
        title="Sad Songs"
        subtitle="Emotional melodies, melancholic acoustics, and late-night heartache"
        icon={CloudRain}
        tracks={discovery?.sad || []}
        badge="Sad"
        onSeeAll={() => handleSelectCategory('sad')}
      />

      {/* 13. Party Hits */}
      <MediaRow
        title="Party Hits"
        subtitle="Turn up the energy with high-octane club anthems and dance tracks"
        icon={Flame}
        tracks={discovery?.party || []}
        badge="Party"
        onSeeAll={() => handleSelectCategory('party')}
      />

      {/* 14. Chill & Relax */}
      <MediaRow
        title="Chill & Relax"
        subtitle="Mellow beats, cozy acoustic guitars, and peaceful evening vibes"
        icon={Coffee}
        tracks={discovery?.chill || []}
        badge="Chill"
        onSeeAll={() => handleSelectCategory('chill')}
      />

      {/* 15. Workout Music */}
      <MediaRow
        title="Workout Music"
        subtitle="High-BPM pumps and rock/synth anthems to crush your personal bests"
        icon={Dumbbell}
        tracks={discovery?.workout || []}
        badge="Workout"
        onSeeAll={() => handleSelectCategory('workout')}
      />

      {/* 16. Trending on Audius */}
      <MediaRow
        title="Trending on Audius"
        subtitle="Decentralized indie releases, EDM drops, and community favorites"
        icon={Disc}
        tracks={discovery?.audius || []}
        badge="Audius 320kbps"
        onSeeAll={() => handleSelectCategory('audius')}
      />

      {/* 17. Popular Music Videos */}
      <MediaRow
        title="Popular Music Videos"
        subtitle="Official high-definition video streams with synchronized lyrics and visuals"
        icon={Video}
        tracks={discovery?.videos || []}
        badge="Official Video"
        onSeeAll={() => handleSelectCategory('video')}
      />

      {/* 18. Made For You */}
      <MediaRow
        title="Made For You"
        subtitle="Recommendations inspired by your listening taste and sonic patterns"
        icon={Sparkles}
        tracks={madeForYouTracks}
        badge="Personalized"
        onSeeAll={() => handleSelectCategory('hits')}
      />

      {/* 19. Recommended for You */}
      <MediaRow
        title="Recommended for You"
        subtitle="Fresh musical discoveries hand-picked across all genres"
        icon={Compass}
        tracks={discovery?.recommended || []}
        badge="Discover"
        onSeeAll={() => handleSelectCategory('recommended')}
      />

      {/* 20. Popular Artists */}
      <section id="popular-artists" className="mb-8 scroll-mt-24 pt-4">
        <div className="flex items-center justify-between mb-4 px-1">
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <Award className="w-5 h-5 text-cyan-400" />
              Popular Artists
            </h3>
            <p className="text-xs sm:text-sm text-vasufy-subdued mt-0.5">
              Top creators and vocalists trending on SONIQ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
          {popularArtists.map((artist) => (
            <ArtistCard key={artist.id || artist._id} artist={artist} />
          ))}
        </div>
      </section>

      {/* 21. Featured Albums & EPs */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4 px-1">
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <Disc className="w-5 h-5 text-indigo-400" />
              Featured Albums & EPs
            </h3>
            <p className="text-xs sm:text-sm text-vasufy-subdued mt-0.5">
              Full-length masterworks and studio albums
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {featuredAlbums.map((album) => (
            <MusicCard key={album.id || album._id} item={album} type="album" />
          ))}
        </div>
      </section>

      {/* 22. Curated Editorial Playlists */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4 px-1">
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              Editorial Playlists
            </h3>
            <p className="text-xs sm:text-sm text-vasufy-subdued mt-0.5">
              Handcrafted soundscapes for every mood
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {playlists.map((pl) => (
            <MusicCard key={pl.id || pl._id} item={pl} type="playlist" />
          ))}
        </div>
      </section>
    </div>
  );
};
