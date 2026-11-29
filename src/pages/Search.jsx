import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search as SearchIcon, X, Play, Pause, Loader2, AlertCircle, Globe, Sparkles, ListPlus, ListVideo } from 'lucide-react';
import { GENRES, TRACKS, ARTISTS, ALBUMS } from '../data/mockData';
import { songsAPI } from '../services/api';
import { TrackRow } from '../components/common/TrackRow';
import { ArtistCard } from '../components/common/ArtistCard';
import { MusicCard } from '../components/common/MusicCard';
import { TrackActionMenu } from '../components/common/TrackActionMenu';
import { usePlayer } from '../context/PlayerContext';
import { getTrackCover, handleCoverError } from '../utils/mediaMetadata';

const SOURCE_FILTERS = [
  { id: 'all', label: 'All Sources', icon: Globe },
  { id: 'youtube', label: 'YouTube Official', countColor: 'text-red-400' },
  { id: 'audius', label: 'Audius (320kbps)', countColor: 'text-purple-400' },
  { id: 'jamendo', label: 'Jamendo (CC)', countColor: 'text-amber-400' },
  { id: 'local', label: 'SONIQ Local', countColor: 'text-emerald-400' }
];

export const Search = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentTrack, isPlaying, playTrack, togglePlay, addToQueue, playNext } = usePlayer();
  
  const queryParam = searchParams.get('q') || '';
  const [searchTerm, setSearchTerm] = useState(queryParam);
  const [selectedSource, setSelectedSource] = useState('all');
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [providerCounts, setProviderCounts] = useState(null);

  const [genres, setGenres] = useState(GENRES);
  const [searchResults, setSearchResults] = useState({
    songs: [],
    artists: [],
    albums: [],
    topResult: null
  });

  const debounceTimerRef = useRef(null);

  // Sync state if URL query param changes
  useEffect(() => {
    setSearchTerm(queryParam);
  }, [queryParam]);

  // Load browse genres on mount
  useEffect(() => {
    let isMounted = true;
    async function loadGenres() {
      try {
        const res = await songsAPI.getGenres();
        if (isMounted && res?.data?.genres?.length > 0) {
          const colors = [
            'from-rose-600 to-pink-800',
            'from-emerald-600 to-teal-800',
            'from-indigo-600 to-purple-800',
            'from-amber-600 to-orange-800',
            'from-blue-600 to-cyan-800',
            'from-fuchsia-600 to-purple-900',
            'from-teal-600 to-emerald-900',
            'from-red-600 to-rose-900'
          ];
          const mapped = res.data.genres.map((g, i) => ({
            id: 'genre-' + g.name.toLowerCase(),
            name: g.name,
            color: colors[i % colors.length],
            image: g.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
            count: g.count
          }));
          setGenres(mapped);
        }
      } catch (e) {}
    }
    loadGenres();
    return () => { isMounted = false; };
  }, []);

  // Multi-source live search with debounce
  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setSearchResults({ songs: [], artists: [], albums: [], topResult: null });
      setProviderCounts(null);
      setIsLoading(false);
      setSearchError(null);
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    setIsLoading(true);
    setSearchError(null);

    debounceTimerRef.current = setTimeout(async () => {
      try {
        // Run unified search and catalog search in parallel
        const [unifiedRes, catalogRes] = await Promise.all([
          songsAPI.unifiedSearch({ q: trimmed, source: selectedSource, limit: 30 }).catch(() => null),
          songsAPI.search(trimmed).catch(() => null)
        ]);

        const unifiedSongs = unifiedRes?.data?.songs || [];
        const catalogSongs = catalogRes?.data?.songs || [];
        const artists = catalogRes?.data?.artists || [];
        const albums = catalogRes?.data?.albums || [];

        if (unifiedRes?.data?.countsByProvider) {
          setProviderCounts(unifiedRes.data.countsByProvider);
        }

        // Helper to normalize strings for robust comparison
        const normStr = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

        // Check if an item is a genuine MongoDB database song with valid artwork
        const isReliableDbTrack = (track) => {
          if (!track) return false;
          const isDbId = track._id && /^[0-9a-fA-F]{24}$/.test(String(track._id));
          const cover = (track.coverImage || track.image || '').trim();
          const hasValidArtwork = Boolean(cover && !cover.includes('localhost') && !cover.includes('127.0.0.1') && cover !== 'undefined' && cover !== 'null');
          return isDbId && hasValidArtwork;
        };

        // Combine catalog and unified songs with title + artist deduplication
        const dedupTrackMap = new Map();
        const mergedSongs = [];

        // Priority ordering: catalog database songs first, then unified search songs
        [...catalogSongs, ...unifiedSongs].forEach(track => {
          const id = track.id || track._id;
          if (!id) return;
          const normTitle = normStr(track.title);
          const normArtist = normStr(track.artist || track.primaryArtist);
          const trackKey = normTitle && normArtist ? `${normTitle}:::${normArtist}` : `id:::${id}`;

          const norm = {
            ...track,
            id,
            _id: id,
            youtubeVideoId: track.youtubeVideoId || track.videoId
          };

          if (!dedupTrackMap.has(trackKey)) {
            dedupTrackMap.set(trackKey, norm);
            mergedSongs.push(norm);
          } else {
            const existing = dedupTrackMap.get(trackKey);
            // If existing is not a database record (e.g. synthetic yt_*), but candidate is a genuine DB record with reliable artwork,
            // replace with the database record to preserve official metadata and working artwork
            if (!isReliableDbTrack(existing) && isReliableDbTrack(norm)) {
              const idx = mergedSongs.indexOf(existing);
              if (idx !== -1) {
                mergedSongs[idx] = norm;
              }
              dedupTrackMap.set(trackKey, norm);
            }
          }
        });

        let top = null;
        if (mergedSongs.length > 0) {
          const exact = mergedSongs.find(s => normStr(s.title) === normStr(trimmed));
          top = exact ? { type: 'song', item: exact } : { type: 'song', item: mergedSongs[0] };
        } else if (artists.length > 0) {
          top = { type: 'artist', item: artists[0] };
        } else if (albums.length > 0) {
          top = { type: 'album', item: albums[0] };
        }

        setSearchResults({
          songs: mergedSongs,
          artists,
          albums,
          topResult: top
        });
      } catch (err) {
        console.warn('Search query error:', err.message);
        setSearchError('Network error connecting to external providers. Displaying cached catalogue.');
        const regex = new RegExp(trimmed, 'i');
        const fallbackSongs = TRACKS.filter(t => regex.test(t.title) || regex.test(t.artist) || regex.test(t.genre));
        const fallbackArtists = ARTISTS.filter(a => regex.test(a.name));
        const fallbackAlbums = ALBUMS.filter(al => regex.test(al.title) || regex.test(al.artist));
        setSearchResults({
          songs: fallbackSongs,
          artists: fallbackArtists,
          albums: fallbackAlbums,
          topResult: fallbackSongs[0] ? { type: 'song', item: fallbackSongs[0] } : null
        });
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchTerm, selectedSource]);

  const handleInputChange = (e) => {
    const val = e.target.value;
    setSearchTerm(val);
    if (val.trim()) {
      setSearchParams({ q: val });
    } else {
      setSearchParams({});
    }
  };

  const clearSearch = () => {
    setSearchTerm('');
    setSearchParams({});
    setSearchResults({ songs: [], artists: [], albums: [], topResult: null });
    setProviderCounts(null);
  };

  const topItem = searchResults.topResult?.item;
  const topItemId = topItem?.id || topItem?._id;
  const currentId = currentTrack?.id || currentTrack?._id;
  const isTopPlaying = topItemId === currentId && isPlaying;
  const isTopSong = Boolean(topItem && (topItem.youtubeVideoId || topItem.videoId || topItem.audioUrl || topItem.streamUrl || topItem.permittedStreamingMethod === "official_youtube_embed" || topItem.albumTitle));
  const normTopItem = topItem ? {
    ...topItem,
    id: topItem.id || topItem._id,
    _id: topItem._id || topItem.id,
    youtubeVideoId: topItem.youtubeVideoId || topItem.videoId
  } : null;

  const handleTopResultPlay = (e) => {
    e.stopPropagation();
    if (!topItem) return;
    const isYt = Boolean(topItem.youtubeVideoId || topItem.videoId || topItem.permittedStreamingMethod === "official_youtube_embed" || topItem.provider === "youtube");
    const isAudio = Boolean(topItem.audioUrl || topItem.streamUrl);

    if (isYt || isAudio) {
      if (currentId === topItemId) {
        togglePlay();
      } else {
        const normTopItem = {
          ...topItem,
          id: topItem.id || topItem._id,
          _id: topItem._id || topItem.id,
          youtubeVideoId: topItem.youtubeVideoId || topItem.videoId
        };
        playTrack(normTopItem, searchResults.songs);
      }
    } else if (topItem.name) {
      navigate(`/artist/${topItemId}`);
    } else if (topItem.title) {
      navigate(`/album/${topItemId}`);
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8 animate-in fade-in duration-300 select-none">
      {/* Search Header Bar with Debounce & Loading Indicator */}
      <div className="space-y-3 max-w-3xl">
        <div className="relative">
          <SearchIcon className="w-5 h-5 text-vasufy-subdued absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search Bollywood, Hollywood, Punjabi, Lo-Fi, K-Pop, EDM, Classical..."
            value={searchTerm}
            onChange={handleInputChange}
            className="w-full bg-vasufy-card text-white text-base pl-12 pr-16 py-3.5 rounded-full border border-vasufy-border focus:border-vasufy-primary focus:outline-none focus:ring-2 focus:ring-vasufy-primary/30 transition-all shadow-md placeholder:text-vasufy-muted font-medium"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {isLoading && (
              <Loader2 className="w-4 h-4 text-vasufy-primary animate-spin mr-1" />
            )}
            {searchTerm && (
              <button
                onClick={clearSearch}
                title="Clear search"
                className="w-9 h-9 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white active:scale-95 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Multi-Source Provider Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
          {SOURCE_FILTERS.map((filter) => {
            const isSelected = selectedSource === filter.id;
            const Icon = filter.icon;
            return (
              <button
                key={filter.id}
                onClick={() => setSelectedSource(filter.id)}
                className={`px-3 py-1.5 rounded-full font-semibold transition-all duration-150 shrink-0 flex items-center gap-1.5 border ${
                  isSelected
                    ? 'bg-vasufy-primary text-black border-vasufy-primary shadow-sm'
                    : 'bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white border-vasufy-border/60'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                <span>{filter.label}</span>
              </button>
            );
          })}
        </div>

        {/* Global Catalog Provenance & Status Chip */}
        {providerCounts && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-vasufy-subdued font-mono">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/60 text-emerald-400 border border-emerald-500/20">
              <Sparkles className="w-3 h-3" />
              {providerCounts.totalPlayable || searchResults.songs.length} Genuinely Playable Tracks
            </span>
            {providerCounts.youtube > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-red-950/50 text-red-300 border border-red-500/20">
                YouTube: {providerCounts.youtube}
              </span>
            )}
            {providerCounts.audius > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-purple-950/50 text-purple-300 border border-purple-500/20">
                Audius: {providerCounts.audius}
              </span>
            )}
            {providerCounts.jamendo > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-amber-950/50 text-amber-300 border border-amber-500/20">
                Jamendo: {providerCounts.jamendo}
              </span>
            )}
            {providerCounts.local > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-blue-950/50 text-blue-300 border border-blue-500/20">
                Local: {providerCounts.local}
              </span>
            )}
          </div>
        )}
      </div>

      {searchError && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{searchError}</span>
        </div>
      )}

      {/* When Search Query is Present -> Show Categorized Search Results */}
      {searchTerm.trim() ? (
        <div className="space-y-6 sm:space-y-8">
          {isLoading && searchResults.songs.length === 0 && searchResults.artists.length === 0 && searchResults.albums.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-vasufy-subdued gap-3">
              <Loader2 className="w-8 h-8 text-vasufy-primary animate-spin" />
              <p className="text-sm">Searching global multi-source catalogue...</p>
            </div>
          ) : searchResults.songs.length === 0 && searchResults.artists.length === 0 && searchResults.albums.length === 0 ? (
            <div className="text-center py-16 sm:py-20 bg-vasufy-card/30 rounded-2xl border border-vasufy-border/40 px-4">
              <p className="text-lg sm:text-xl font-bold text-white">No results found for "{searchTerm}"</p>
              <p className="text-xs text-vasufy-subdued mt-2 max-w-md mx-auto">
                Try searching for Bollywood singers (Arijit Singh, Sonu Nigam), international artists, genres (Lo-fi, EDM, Classical), or paste an official YouTube video ID.
              </p>
            </div>
          ) : (
            <>
              {/* Top Result + Songs 2-Column Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
                {/* Top Result Card */}
                {topItem && (
                  <div className="lg:col-span-5">
                    <h3 className="text-base sm:text-lg font-bold text-white mb-2.5 sm:mb-3">Top Result</h3>
                    <div 
                      onClick={() => {
                        const isYt = Boolean(topItem.youtubeVideoId || topItem.videoId || topItem.permittedStreamingMethod === "official_youtube_embed" || topItem.provider === "youtube");
                        const isAudio = Boolean(topItem.audioUrl || topItem.streamUrl);

                        if (isYt || isAudio) {
                          const normTopItem = {
                            ...topItem,
                            id: topItem.id || topItem._id,
                            _id: topItem._id || topItem.id,
                            youtubeVideoId: topItem.youtubeVideoId || topItem.videoId
                          };
                          playTrack(normTopItem, searchResults.songs);
                        } else if (topItem.name) {
                          navigate(`/artist/${topItemId}`);
                        } else if (topItem.title) {
                          navigate(`/album/${topItemId}`);
                        }
                      }}
                      className="p-4 sm:p-5 rounded-2xl bg-vasufy-card hover:bg-vasufy-cardHover border border-vasufy-border/60 transition-all duration-300 group cursor-pointer relative shadow-md active:scale-[0.99]"
                    >
                      <img
                        src={getTrackCover(topItem)}
                        onError={handleCoverError}
                        alt={topItem.title || topItem.name}
                        className={`w-20 h-20 sm:w-24 sm:h-24 object-cover shadow-lg mb-3 sm:mb-4 ${
                          topItem.name ? 'rounded-full' : 'rounded-xl'
                        }`}
                      />
                      <h4 className="text-xl sm:text-2xl font-black text-white truncate group-hover:text-vasufy-primary transition-colors">
                        {topItem.title || topItem.name}
                      </h4>
                      <p className="text-xs text-vasufy-subdued mt-1 flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-black/40 text-white font-medium text-[10px]">
                          {topItem.name ? 'Artist' : topItem.albumTitle ? 'Song' : 'Album'}
                        </span>
                        {topItem.provider && (
                          <span className="px-2 py-0.5 rounded-full bg-vasufy-input text-vasufy-muted font-mono text-[10px]">
                            {topItem.provider.toUpperCase()}
                          </span>
                        )}
                        <span className="truncate">
                          {topItem.artist || (topItem.monthlyListeners ? `${topItem.monthlyListeners} monthly listeners` : 'Catalogue Master')}
                        </span>
                      </p>
                      {/* Action Controls Deck: Play Next + Add to Queue + Action Menu + Play */}
                      <div className="absolute bottom-4 right-4 sm:bottom-5 sm:right-5 flex items-center gap-1.5 sm:gap-2">
                        {isTopSong && normTopItem && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playNext(normTopItem);
                              }}
                              title="Play Next"
                              aria-label="Play Next"
                              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10 backdrop-blur-md shadow-md active:scale-95 transition-all cursor-pointer"
                            >
                              <ListVideo className="w-4 h-4 text-emerald-400" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                addToQueue(normTopItem);
                              }}
                              title="Add to Queue"
                              aria-label="Add to Queue"
                              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10 backdrop-blur-md shadow-md active:scale-95 transition-all cursor-pointer"
                            >
                              <ListPlus className="w-4 h-4 text-vasufy-primary" />
                            </button>
                            <TrackActionMenu track={normTopItem} size="md" align="right" direction="up" />
                          </>
                        )}
                        <button
                          type="button"
                          onClick={handleTopResultPlay}
                          title={isTopPlaying ? "Pause" : "Play"}
                          aria-label={isTopPlaying ? "Pause" : "Play"}
                          className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-vasufy-primary text-black flex items-center justify-center shadow-play-btn transition-all duration-200 active:scale-95 cursor-pointer ${
                            isTopPlaying ? 'opacity-100 scale-100' : 'opacity-100 sm:opacity-95 sm:group-hover:opacity-100 group-hover:scale-105'
                          }`}
                        >
                          {isTopPlaying ? (
                            <Pause className="w-5 h-5 fill-black text-black" />
                          ) : (
                            <Play className="w-5 h-5 fill-black text-black ml-0.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Matching Songs List */}
                {searchResults.songs.length > 0 && (
                  <div className={topItem ? "lg:col-span-7" : "lg:col-span-12"}>
                    <h3 className="text-base sm:text-lg font-bold text-white mb-2.5 sm:mb-3">
                      Playable Songs ({searchResults.songs.length})
                    </h3>
                    <div className="space-y-1">
                      {searchResults.songs.slice(0, 10).map((track, i) => (
                        <TrackRow key={track.id || track._id} track={track} index={i} playlistContext={searchResults.songs} />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Matching Artists */}
              {searchResults.artists.length > 0 && (
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2.5 sm:mb-3">Artists</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                    {searchResults.artists.map(artist => (
                      <ArtistCard key={artist.id || artist._id} artist={artist} />
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Albums */}
              {searchResults.albums.length > 0 && (
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2.5 sm:mb-3">Albums</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                    {searchResults.albums.map(album => (
                      <MusicCard key={album.id || album._id} item={album} type="album" />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        /* When Search Query is Empty -> Show All Browse Categories */
        <div>
          <h3 className="font-display font-extrabold text-lg sm:text-xl text-white mb-3 sm:mb-4">
            Browse All Categories
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-4">
            {genres.map((genre) => (
              <div
                key={genre.id || genre.name}
                onClick={() => setSearchParams({ q: genre.name })}
                className={`relative aspect-[16/10] sm:aspect-square rounded-2xl bg-gradient-to-br ${genre.color || 'from-emerald-700 to-teal-900'} p-3.5 sm:p-5 overflow-hidden cursor-pointer hover:scale-[1.02] active:scale-[0.99] transition-all duration-300 shadow-md group`}
              >
                <div>
                  <h4 className="font-display font-black text-base sm:text-xl md:text-2xl text-white tracking-tight z-10 relative pr-4">
                    {genre.name}
                  </h4>
                  {genre.count > 0 && (
                    <span className="text-[11px] text-white/80 font-mono z-10 relative">
                      {genre.count} tracks
                    </span>
                  )}
                </div>

                {/* Rotated Angle Card Artwork */}
                <img
                  src={genre.image || genre.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80'}
                  alt={genre.name}
                  className="w-16 h-16 sm:w-24 sm:h-24 md:w-28 md:h-28 object-cover rounded-xl shadow-2xl absolute -bottom-1 -right-2 sm:-bottom-2 sm:-right-3 rotate-[25deg] group-hover:rotate-[15deg] group-hover:scale-110 transition-all duration-300 opacity-90"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
