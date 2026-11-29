import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Disc,
  Loader2,
  Search,
  Mic2,
  Music,
  Sliders,
  ChevronDown,
  ChevronUp,
  Users,
  Info,
  Calendar,
  Sparkles
} from 'lucide-react';
import { ARTISTS } from '../data/mockData';
import { HeroHeader } from '../components/common/HeroHeader';
import { TrackRow } from '../components/common/TrackRow';
import { ArtistCard } from '../components/common/ArtistCard';
import { artistsAPI, songsAPI } from '../services/api';
import { usePlayer } from '../context/PlayerContext';

const LOCAL_FOLLOWS_KEY = 'soniq_followed_artists';

export const ArtistDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { playTrack } = usePlayer();

  const [artist, setArtist] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [discography, setDiscography] = useState({ albums: [], singles: [] });
  const [similarArtists, setSimilarArtists] = useState([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [showAllTracks, setShowAllTracks] = useState(false);
  const [discoFilter, setDiscoFilter] = useState('all'); // 'all' | 'albums' | 'singles'
  const [loading, setLoading] = useState(true);

  const cleanId = (id || '').toLowerCase().trim().replace(/^artist-/, "");

  useEffect(() => {
    let isMounted = true;
    setShowAllTracks(false);
    setDiscoFilter('all');

    async function loadArtist() {
      setLoading(true);
      try {
        // Read local storage follow state
        let localFollows = [];
        try {
          localFollows = JSON.parse(localStorage.getItem(LOCAL_FOLLOWS_KEY) || '[]');
        } catch {
          localFollows = [];
        }

        const res = await artistsAPI.getById(id);
        if (!isMounted) return;

        if (res?.data?.artist) {
          const loadedArtist = res.data.artist;
          setArtist(loadedArtist);

          const fetchedTracks = res.data.tracks || [];
          setTracks(fetchedTracks);

          const disco = res.data.discography || {
            albums: res.data.albums || [],
            singles: res.data.singles || []
          };
          setDiscography(disco);

          setSimilarArtists(res.data.similarArtists || []);

          // Sync follow status from API or local storage
          const followedLocally = localFollows.includes(cleanId) || localFollows.includes(loadedArtist.id);
          setIsFollowing(Boolean(res.data.isFollowing || followedLocally));
          setLoading(false);
          return;
        }

        // Fallback to local mock catalog if API did not match
        const fallbackArtist = ARTISTS.find(a => 
          a.id === cleanId || 
          a.name.toLowerCase() === cleanId ||
          a.name.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanId.replace(/[^a-z0-9]/g, "")
        ) || ARTISTS[0];

        if (fallbackArtist) {
          setArtist(fallbackArtist);
          try {
            const uSearch = await songsAPI.unifiedSearch({ query: fallbackArtist.name, limit: 15 });
            setTracks(uSearch?.data?.songs || []);
          } catch {
            setTracks([]);
          }
          setIsFollowing(localFollows.includes(fallbackArtist.id));
          setLoading(false);
          return;
        }
      } catch (err) {
        console.warn('Artist API fetch error, fallback:', err.message);
      }

      if (isMounted) {
        const fallback = ARTISTS[0];
        setArtist(fallback);
        try {
          const uSearch = await songsAPI.unifiedSearch({ query: fallback.name, limit: 15 });
          setTracks(uSearch?.data?.songs || []);
        } catch {
          setTracks([]);
        }
        setLoading(false);
      }
    }

    loadArtist();
    return () => { isMounted = false; };
  }, [id, cleanId]);

  const handleToggleFollow = async () => {
    const nextState = !isFollowing;
    setIsFollowing(nextState);

    // Update guest persistence in localStorage
    try {
      const stored = JSON.parse(localStorage.getItem(LOCAL_FOLLOWS_KEY) || '[]');
      const artistKey = artist?.id || cleanId;
      let updated;
      if (nextState) {
        updated = Array.from(new Set([...stored, artistKey]));
      } else {
        updated = stored.filter(item => item !== artistKey);
      }
      localStorage.setItem(LOCAL_FOLLOWS_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('LocalStorage error while updating follows:', e);
    }

    // Inform backend for authenticated persistence
    try {
      await artistsAPI.toggleFollow(artist?.id || cleanId);
    } catch {
      // Backend error silently handled; local state preserved for seamless experience
    }
  };

  if (loading || !artist) {
    return (
      <div className="py-28 flex flex-col items-center justify-center text-vasufy-subdued gap-3">
        <Loader2 className="w-8 h-8 text-[#1ed760] animate-spin" />
        <p className="text-sm font-medium">Loading artist profile & discography...</p>
      </div>
    );
  }

  // Filter discography items based on active sub-tab
  const allDiscographyItems = [
    ...(discography.albums || []).map(a => ({ ...a, category: 'album' })),
    ...(discography.singles || []).map(s => ({ ...s, category: 'single' }))
  ].sort((a, b) => parseInt(b.year || '0', 10) - parseInt(a.year || '0', 10));

  const filteredDiscography = allDiscographyItems.filter(item => {
    if (discoFilter === 'albums') return item.category === 'album';
    if (discoFilter === 'singles') return item.category === 'single';
    return true;
  });

  // Top 5 popular tracks by default, expandable
  const visibleTracks = showAllTracks ? tracks : tracks.slice(0, 5);

  return (
    <div className="animate-in fade-in duration-300 pb-28">
      {/* Spotify-style Hero Header */}
      <HeroHeader
        type={artist.verified ? "VERIFIED ARTIST" : "POPULAR ARTIST"}
        title={artist.name}
        description={artist.bio}
        coverImage={artist.image || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80'}
        stats={`Verified Artist • ${tracks.length} popular track${tracks.length === 1 ? '' : 's'}`}
        gradientColor="from-emerald-950/90 via-teal-950/50 to-vasufy-bg"
        tracks={tracks}
        isArtist={true}
        onFollow={handleToggleFollow}
        isFollowing={isFollowing}
        primaryRole={artist.primaryRole}
      />

      <div className="p-4 sm:p-6 md:p-8 space-y-10 sm:space-y-12 max-w-7xl mx-auto">
        {/* 1. Popular Tracks Section */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-extrabold text-xl sm:text-2xl text-white flex items-center gap-2.5">
              <Disc className="w-6 h-6 text-[#1ed760]" />
              Popular Tracks
            </h3>
            <button
              onClick={() => navigate(`/search?q=${encodeURIComponent(artist.name)}`)}
              className="text-xs sm:text-sm font-semibold text-vasufy-subdued hover:text-white transition-colors flex items-center gap-1.5 hover:underline"
            >
              <Search className="w-3.5 h-3.5" />
              Search all catalogue
            </button>
          </div>

          <div className="bg-vasufy-card/50 rounded-2xl p-2 sm:p-3 border border-vasufy-border/40 divide-y divide-white/5 shadow-sm">
            {tracks.length > 0 ? (
              visibleTracks.map((track, i) => (
                <TrackRow
                  key={track.id || track._id || track.youtubeVideoId}
                  track={track}
                  index={i}
                  playlistContext={tracks}
                />
              ))
            ) : (
              <p className="p-8 text-xs text-vasufy-subdued text-center font-medium">
                No tracks currently indexed for this artist.
              </p>
            )}
          </div>

          {tracks.length > 5 && (
            <div className="mt-3">
              <button
                onClick={() => setShowAllTracks(prev => !prev)}
                className="px-4 py-2 rounded-full text-xs font-bold text-vasufy-subdued hover:text-white hover:bg-white/5 transition-all flex items-center gap-1.5 uppercase tracking-wider"
              >
                {showAllTracks ? (
                  <>
                    Show less
                    <ChevronUp className="w-4 h-4 text-[#1ed760]" />
                  </>
                ) : (
                  <>
                    See more ({tracks.length - 5} more)
                    <ChevronDown className="w-4 h-4 text-[#1ed760]" />
                  </>
                )}
              </button>
            </div>
          )}
        </section>

        {/* 2. Discography Section (Albums, Singles & EPs) */}
        {allDiscographyItems.length > 0 && (
          <section>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="font-display font-extrabold text-xl sm:text-2xl text-white flex items-center gap-2.5">
                  <Music className="w-6 h-6 text-[#1ed760]" />
                  Discography
                </h3>
                <p className="text-xs sm:text-sm text-vasufy-subdued mt-0.5">
                  Official studio releases, albums, singles, and motion picture soundtracks
                </p>
              </div>

              {/* Sub-tabs / Filters */}
              <div className="flex items-center gap-2 bg-vasufy-card/80 p-1 rounded-full border border-vasufy-border/50 self-start sm:self-auto">
                <button
                  onClick={() => setDiscoFilter('all')}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
                    discoFilter === 'all'
                      ? 'bg-white text-black shadow-sm'
                      : 'text-vasufy-subdued hover:text-white'
                  }`}
                >
                  All Releases
                </button>
                <button
                  onClick={() => setDiscoFilter('albums')}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
                    discoFilter === 'albums'
                      ? 'bg-white text-black shadow-sm'
                      : 'text-vasufy-subdued hover:text-white'
                  }`}
                >
                  Albums ({discography.albums?.length || 0})
                </button>
                <button
                  onClick={() => setDiscoFilter('singles')}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
                    discoFilter === 'singles'
                      ? 'bg-white text-black shadow-sm'
                      : 'text-vasufy-subdued hover:text-white'
                  }`}
                >
                  Singles & EPs ({discography.singles?.length || 0})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
              {filteredDiscography.map((item) => (
                <div
                  key={item.id}
                  onClick={() => navigate(`/search?q=${encodeURIComponent(item.title)}`)}
                  className="p-3 sm:p-3.5 rounded-2xl bg-vasufy-card/60 hover:bg-vasufy-cardHover border border-vasufy-border/40 hover:border-vasufy-border transition-all duration-300 group cursor-pointer flex flex-col shadow-sm select-none"
                >
                  <div className="relative aspect-square w-full rounded-xl overflow-hidden mb-3 bg-vasufy-input shadow-md ring-1 ring-white/10 group-hover:ring-[#1ed760]/30 transition-all">
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[10px] font-bold text-white uppercase tracking-wider border border-white/10">
                      {item.category === 'album' ? 'Album' : 'Single'}
                    </div>
                  </div>

                  <h4 className="text-xs sm:text-sm font-bold text-white truncate w-full group-hover:text-[#1ed760] transition-colors">
                    {item.title}
                  </h4>
                  <div className="flex items-center justify-between text-[11px] text-vasufy-subdued mt-1 font-medium">
                    <span>{item.year}</span>
                    <span>{item.tracksCount} {item.tracksCount === 1 ? 'track' : 'tracks'}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Artist Information & Biography Section */}
        <section className="bg-gradient-to-br from-vasufy-card/80 to-vasufy-card/40 border border-vasufy-border/50 rounded-3xl p-5 sm:p-7 shadow-lg">
          <div className="flex items-center gap-2.5 mb-4">
            <Info className="w-5 h-5 text-[#1ed760]" />
            <h3 className="font-display font-extrabold text-xl text-white">
              About {artist.name}
            </h3>
          </div>

          <p className="text-sm sm:text-base text-vasufy-text leading-relaxed mb-6 font-normal">
            {artist.bio}
          </p>

          {/* Role Badges */}
          {Array.isArray(artist.roles) && artist.roles.length > 0 && (
            <div className="mb-6">
              <span className="text-xs uppercase font-bold text-vasufy-subdued tracking-wider block mb-2">
                Roles & Expertise
              </span>
              <div className="flex flex-wrap gap-2">
                {artist.roles.map((r, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-full text-xs font-semibold bg-white/5 border border-white/10 text-emerald-300"
                  >
                    {r}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Distinguished Singer vs. Composer Credits */}
          {(artist.singerCredits || artist.composerCredits) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/10">
              {artist.singerCredits && (
                <div className="bg-black/30 rounded-2xl p-4 border border-white/5">
                  <div className="flex items-center gap-2 mb-2 text-[#1ed760]">
                    <Mic2 className="w-4 h-4" />
                    <span className="text-xs uppercase font-bold tracking-wider text-white">
                      Playback Singer Credits
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-vasufy-subdued leading-relaxed">
                    {artist.singerCredits}
                  </p>
                </div>
              )}

              {artist.composerCredits && (
                <div className="bg-black/30 rounded-2xl p-4 border border-white/5">
                  <div className="flex items-center gap-2 mb-2 text-cyan-400">
                    <Sliders className="w-4 h-4" />
                    <span className="text-xs uppercase font-bold tracking-wider text-white">
                      Music Direction & Composition
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-vasufy-subdued leading-relaxed">
                    {artist.composerCredits}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 4. Similar Artists Section ("Fans Also Like") */}
        {similarArtists.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4 px-1">
              <div>
                <h3 className="font-display font-extrabold text-xl sm:text-2xl text-white flex items-center gap-2.5">
                  <Users className="w-6 h-6 text-cyan-400" />
                  Fans Also Like
                </h3>
                <p className="text-xs sm:text-sm text-vasufy-subdued mt-0.5">
                  Similar renowned vocalists and composers in Indian cinema
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
              {similarArtists.map((simArtist) => (
                <ArtistCard key={simArtist.id || simArtist._id} artist={simArtist} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};