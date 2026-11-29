import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, Sparkles, TrendingUp, Disc, Globe, Layers, ArrowLeft, Calendar, Radio } from 'lucide-react';
import { TRACKS, PLAYLISTS } from '../data/mockData';
import { MusicCard } from '../components/common/MusicCard';
import { TrackRow } from '../components/common/TrackRow';
import { songsAPI, playlistsAPI } from '../services/api';

const DEFAULT_HINDI_ERAS = [
  { id: '2000-2009', label: '2000–2009 Classics', desc: 'Golden Era Melody & Millennium Bollywood', badge: '179 Tracks' },
  { id: '2010-2019', label: '2010–2019 Hits', desc: 'Acoustic Soul, Romantic Anthems & Modern Classics', badge: '206 Tracks' },
  { id: '2020-2026', label: '2020–2026 Modern', desc: 'Streaming Blockbusters, Indie & Latest Chartbusters', badge: '180 Tracks' },
  { id: 'unknown', label: 'Historical Core', desc: '20th Century Archival & Classical Recordings', badge: '1,935 Tracks' }
];

export const Explore = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlGenre = searchParams.get('genre');
  const urlLanguage = searchParams.get('language');
  const urlTab = searchParams.get('tab');
  const urlEra = searchParams.get('era');

  const [selectedTag, setSelectedTag] = useState(urlEra ? `Era: ${urlEra}` : (urlGenre || urlLanguage || urlTab || 'All'));
  const [selectedEra, setSelectedEra] = useState(urlEra || null);
  const [hindiEras, setHindiEras] = useState(DEFAULT_HINDI_ERAS);
  const [genres, setGenres] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [newReleases, setNewReleases] = useState([]);
  const [chartToppers, setChartToppers] = useState(TRACKS);
  const [playlists, setPlaylists] = useState(PLAYLISTS);
  const [filteredTracks, setFilteredTracks] = useState([]);
  const [isFiltering, setIsFiltering] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 18, total: 0, pages: 1 });
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const tags = [
    'All',
    'Hindi Eras',
    'New Releases',
    'Charts',
    'Ambient',
    'Electronic',
    'Rock',
    'Pop',
    'Lo-Fi',
    'Languages',
    'Genres'
  ];

  // Fetch initial catalogue metadata
  useEffect(() => {
    let isMounted = true;
    async function loadExploreData() {
      try {
        const [genRes, langRes, newRes, trendRes, plRes, era1Res, era2Res, era3Res, eraCoreRes] = await Promise.allSettled([
          songsAPI.getGenres(),
          songsAPI.getLanguages(),
          songsAPI.getNewReleases({ limit: 12 }),
          songsAPI.getTrending({ limit: 12 }),
          playlistsAPI.getPlaylists(),
          songsAPI.getSongs({ language: 'Hindi', era: '2000-2009', limit: 1 }),
          songsAPI.getSongs({ language: 'Hindi', era: '2010-2019', limit: 1 }),
          songsAPI.getSongs({ language: 'Hindi', era: '2020-2026', limit: 1 }),
          songsAPI.getSongs({ language: 'Hindi', era: 'unknown', limit: 1 })
        ]);

        if (!isMounted) return;

        // Dynamically update Era Card counts from live API totals
        const counts = {
          '2000-2009': era1Res.status === 'fulfilled' ? era1Res.value?.data?.pagination?.total : null,
          '2010-2019': era2Res.status === 'fulfilled' ? era2Res.value?.data?.pagination?.total : null,
          '2020-2026': era3Res.status === 'fulfilled' ? era3Res.value?.data?.pagination?.total : null,
          'unknown': eraCoreRes.status === 'fulfilled' ? eraCoreRes.value?.data?.pagination?.total : null
        };

        setHindiEras(prev => prev.map(era => {
          const count = counts[era.id];
          if (typeof count === 'number') {
            return {
              ...era,
              badge: `${count.toLocaleString()} Tracks`
            };
          }
          return era;
        }));

        if (genRes.status === 'fulfilled' && genRes.value?.data?.genres?.length > 0) {
          setGenres(genRes.value.data.genres);
        }

        if (langRes.status === 'fulfilled' && langRes.value?.data?.supportedLanguages?.length > 0) {
          setLanguages(langRes.value.data.supportedLanguages);
        }

        if (newRes.status === 'fulfilled' && newRes.value?.data?.songs?.length > 0) {
          setNewReleases(newRes.value.data.songs);
        }

        if (trendRes.status === 'fulfilled' && trendRes.value?.data?.songs?.length > 0) {
          setChartToppers(trendRes.value.data.songs);
        }

        if (plRes.status === 'fulfilled' && plRes.value?.data?.playlists?.length > 0) {
          setPlaylists(plRes.value.data.playlists);
        }
      } catch (err) {
        console.warn('Explore page catalogue fetch error:', err.message);
      }
    }
    loadExploreData();
    return () => { isMounted = false; };
  }, []);

  // Filter songs dynamically when tag changes
  useEffect(() => {
    let isMounted = true;
    async function applyFilter() {
      if (selectedTag === 'All' || selectedTag === 'Charts' || selectedTag === 'Genres' || selectedTag === 'Languages' || selectedTag === 'Hindi Eras') {
        setFilteredTracks([]);
        setIsFiltering(false);
        setPagination({ page: 1, limit: 18, total: 0, pages: 1 });
        return;
      }

      setIsFiltering(true);
      try {
        if (selectedTag === 'New Releases') {
          const res = await songsAPI.getNewReleases({ limit: 18, page: 1 });
          if (isMounted && res?.data?.songs) {
            setFilteredTracks(res.data.songs);
            setPagination({
              page: 1,
              limit: 18,
              total: res.data?.pagination?.total ?? res.data?.songs?.length ?? 0,
              pages: res.data?.pagination?.pages ?? 1
            });
          }
        } else if (selectedEra || selectedTag.startsWith('Era: ')) {
          const eraId = selectedEra || selectedTag.replace('Era: ', '').trim();
          const res = await songsAPI.getSongs({ language: 'Hindi', era: eraId, limit: 18, page: 1 });
          if (isMounted && res?.data?.songs) {
            setFilteredTracks(res.data.songs);
            setPagination({
              page: 1,
              limit: 18,
              total: res.data?.pagination?.total ?? res.data?.songs?.length ?? 0,
              pages: res.data?.pagination?.pages ?? 1
            });
          }
        } else {
          // Check if tag is a genre or language
          const isLang = languages.some(l => l.name.toLowerCase() === selectedTag.toLowerCase());
          const params = isLang ? { language: selectedTag, limit: 18, page: 1 } : { genre: selectedTag, limit: 18, page: 1 };
          const res = await songsAPI.getSongs(params);
          if (isMounted && res?.data?.songs) {
            setFilteredTracks(res.data.songs);
            setPagination({
              page: 1,
              limit: 18,
              total: res.data?.pagination?.total ?? res.data?.songs?.length ?? 0,
              pages: res.data?.pagination?.pages ?? 1
            });
          }
        }
      } catch (err) {
        console.warn('Filter fetch error:', err.message);
      } finally {
        if (isMounted) setIsFiltering(false);
      }
    }

    applyFilter();
    return () => { isMounted = false; };
  }, [selectedTag, selectedEra, languages]);

  const loadMoreTracks = async () => {
    if (isLoadingMore || pagination.page >= pagination.pages) return;
    setIsLoadingMore(true);
    try {
      const nextPage = pagination.page + 1;
      let res;
      if (selectedTag === 'New Releases') {
        res = await songsAPI.getNewReleases({ page: nextPage, limit: 18 });
      } else if (selectedEra || selectedTag.startsWith('Era: ')) {
        const eraId = selectedEra || selectedTag.replace('Era: ', '').trim();
        res = await songsAPI.getSongs({ language: 'Hindi', era: eraId, page: nextPage, limit: 18 });
      } else {
        const isLang = languages.some(l => l.name.toLowerCase() === selectedTag.toLowerCase());
        const params = isLang 
          ? { language: selectedTag, page: nextPage, limit: 18 } 
          : { genre: selectedTag, page: nextPage, limit: 18 };
        res = await songsAPI.getSongs(params);
      }

      if (res?.data?.songs) {
        setFilteredTracks(prev => [...prev, ...res.data.songs]);
        setPagination(prev => ({
          ...prev,
          page: nextPage,
          total: res.data?.pagination?.total ?? prev.total,
          pages: res.data?.pagination?.pages ?? prev.pages
        }));
      }
    } catch (err) {
      console.warn('Load more tracks error:', err.message);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleTagClick = (tag) => {
    setSelectedTag(tag);
    setSelectedEra(null);
    if (tag === 'All') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: tag });
    }
  };

  const handleEraClick = (eraId, label) => {
    setSelectedEra(eraId);
    setSelectedTag(`Era: ${label}`);
    setSearchParams({ era: eraId });
  };

  const handleLanguageClick = (langName) => {
    setSelectedTag(langName);
    setSelectedEra(null);
    setSearchParams({ language: langName });
  };

  const filteredPlaylists = selectedTag === 'All' 
    ? playlists 
    : playlists.filter(p => p.title.toLowerCase().includes(selectedTag.toLowerCase()) || (p.description && p.description.toLowerCase().includes(selectedTag.toLowerCase())));

  // Color generator for category cards
  const categoryGradients = [
    'from-emerald-800 to-teal-950',
    'from-indigo-800 to-purple-950',
    'from-blue-800 to-cyan-950',
    'from-pink-800 to-rose-950',
    'from-amber-800 to-orange-950',
    'from-violet-800 to-indigo-950',
    'from-cyan-800 to-teal-950',
    'from-fuchsia-800 to-pink-950'
  ];

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-10 animate-in fade-in duration-300 select-none">
      {/* Hero Banner */}
      <div className="relative rounded-3xl bg-gradient-to-r from-emerald-900 via-teal-900 to-indigo-950 p-5 sm:p-8 md:p-10 overflow-hidden shadow-2xl border border-white/10">
        <div className="relative z-10 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30 mb-2 sm:mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            SONIQ Discovery Station
          </span>
          <h1 className="font-display font-black text-2xl sm:text-4xl md:text-5xl text-white tracking-tight mb-2 sm:mb-3">
            Explore New Sound Frontiers
          </h1>
          <p className="text-xs sm:text-sm text-vasufy-subdued leading-relaxed">
            Freshly released master recordings, global multilingual charts, and mood-curated compilations updated in real time.
          </p>
        </div>
        <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2 overflow-x-auto overscroll-x-contain no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-1.5 touch-pan-x">
        {tags.map((tag) => (
          <button
            key={tag}
            onClick={() => handleTagClick(tag)}
            className={`shrink-0 px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold transition-all whitespace-nowrap active:scale-95 ${
              selectedTag === tag
                ? 'bg-vasufy-primary text-black shadow-md shadow-emerald-500/20 font-bold'
                : 'bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white border border-vasufy-border/50'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* When a specific Genre/Language or New Releases tag is active -> Show Filtered Results */}
      {selectedTag !== 'All' && selectedTag !== 'Charts' && selectedTag !== 'Genres' && selectedTag !== 'Languages' && (
        <section>
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleTagClick('All')}
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-vasufy-subdued hover:text-white transition-colors"
                title="Back to all"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h3 className="font-display font-extrabold text-lg sm:text-xl text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-400" />
                {selectedTag} Catalogue
              </h3>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-vasufy-subdued font-mono">
                {pagination.total > filteredTracks.length
                  ? `Showing ${filteredTracks.length} of ${pagination.total} tracks`
                  : `${filteredTracks.length} ${filteredTracks.length === 1 ? 'track' : 'tracks'}`}
              </span>
              <button
                onClick={() => handleTagClick('All')}
                className="text-xs text-vasufy-primary hover:underline font-semibold"
              >
                Clear Filter
              </button>
            </div>
          </div>

          {filteredTracks.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                {filteredTracks.map(track => (
                  <MusicCard key={track.id || track._id} item={track} type="track" />
                ))}
              </div>

              {pagination.total > filteredTracks.length && (
                <div className="flex justify-center mt-6">
                  <button
                    onClick={loadMoreTracks}
                    disabled={isLoadingMore}
                    className="px-6 py-2.5 rounded-full bg-vasufy-card hover:bg-vasufy-cardHover border border-vasufy-border/60 hover:border-vasufy-primary/50 text-white font-medium text-xs transition-all shadow-md active:scale-95 disabled:opacity-50"
                  >
                    {isLoadingMore ? 'Loading tracks...' : `Load More Tracks (${filteredTracks.length} of ${pagination.total})`}
                  </button>
                </div>
              )}
            </>
          ) : isFiltering ? (
            <div className="py-12 text-center text-vasufy-subdued text-xs font-mono">
              Loading {selectedTag} catalogue tracks...
            </div>
          ) : (
            <div className="py-12 px-6 text-center bg-vasufy-card/40 rounded-3xl border border-vasufy-border/40 max-w-md mx-auto space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-vasufy-subdued shadow-inner">
                <Globe className="w-6 h-6 text-blue-400" />
              </div>
              <h4 className="font-display font-bold text-white text-base">
                {selectedTag} Catalogue Ready
              </h4>
              <p className="text-xs text-vasufy-subdued leading-relaxed">
                No master tracks currently indexed under <span className="text-white font-medium">{selectedTag}</span>. Multi-source indexing for regional language catalogues is expanding regularly.
              </p>
              <button
                onClick={() => handleTagClick('All')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-vasufy-primary text-black font-bold text-xs hover:bg-emerald-400 transition-all shadow-md active:scale-95 mt-1"
              >
                Explore All Music
              </button>
            </div>
          )}
        </section>
      )}

      {/* Hindi Era Discovery Section (Always show on All or highlighted when Hindi Eras tab active) */}
      {(selectedTag === 'All' || selectedTag === 'Hindi Eras') && (
        <section>
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div>
              <h3 className="font-display font-extrabold text-lg sm:text-xl text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                Hindi Music by Release Era
              </h3>
              <p className="text-[11px] sm:text-xs text-vasufy-subdued mt-0.5">
                SONIQ 6,000+ Hindi Catalogue — Millennium, 2010s, Modern Streaming & Archival Classics
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {hindiEras.map((era, idx) => (
              <div
                key={era.id}
                onClick={() => handleEraClick(era.id, era.label)}
                className={`relative overflow-hidden p-4 sm:p-5 rounded-2xl bg-gradient-to-br ${
                  idx === 0 ? 'from-amber-900/60 to-vasufy-card border-amber-500/30' :
                  idx === 1 ? 'from-cyan-900/60 to-vasufy-card border-cyan-500/30' :
                  idx === 2 ? 'from-emerald-900/60 to-vasufy-card border-emerald-500/30' :
                  'from-purple-900/60 to-vasufy-card border-purple-500/30'
                } border hover:border-white/40 transition-all duration-300 cursor-pointer shadow-lg group flex flex-col justify-between min-h-[120px] active:scale-[0.98]`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-white/90 border border-white/10">
                      {era.badge}
                    </span>
                    <h4 className="font-display font-black text-base sm:text-lg text-white mt-2 group-hover:text-vasufy-primary transition-colors">
                      {era.label}
                    </h4>
                  </div>
                  <Radio className="w-5 h-5 text-white/40 group-hover:text-vasufy-primary transition-colors shrink-0" />
                </div>
                <p className="text-xs text-vasufy-subdued mt-2 leading-relaxed">
                  {era.desc}
                </p>
                <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/10 text-[11px] font-semibold text-white/80 group-hover:text-white">
                  <span>Explore Era</span>
                  <span className="group-hover:translate-x-1 transition-transform">→</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Language Categories Section (Always show or highlighted when Languages tab active) */}
      {(selectedTag === 'All' || selectedTag === 'Languages') && (
        <section>
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div>
              <h3 className="font-display font-extrabold text-lg sm:text-xl text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-blue-400" />
                Multilingual Music Exploration
              </h3>
              <p className="text-[11px] sm:text-xs text-vasufy-subdued mt-0.5">
                Indian regional & international language catalogues
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3">
            {(languages.length > 0 ? languages : [
              { name: 'Hindi', count: 0 },
              { name: 'English', count: 0 },
              { name: 'Punjabi', count: 0 },
              { name: 'Bhojpuri', count: 0 },
              { name: 'Haryanvi', count: 0 },
              { name: 'Tamil', count: 0 },
              { name: 'Telugu', count: 0 },
              { name: 'Malayalam', count: 0 },
              { name: 'Kannada', count: 0 },
              { name: 'Marathi', count: 0 },
              { name: 'Bengali', count: 0 },
              { name: 'Gujarati', count: 0 },
              { name: 'Assamese', count: 0 },
              { name: 'Urdu', count: 0 },
              { name: 'Korean', count: 0 },
              { name: 'Japanese', count: 0 },
              { name: 'Spanish', count: 0 },
              { name: 'Arabic', count: 0 },
              { name: 'Unknown', count: 0 }
            ]).map((lang, idx) => (
              <div
                key={lang.name}
                onClick={() => handleLanguageClick(lang.name)}
                className={`relative overflow-hidden p-3 sm:p-4 rounded-2xl bg-gradient-to-br ${categoryGradients[idx % categoryGradients.length]} border border-white/10 hover:border-white/30 transition-all duration-300 cursor-pointer shadow-md group flex flex-col justify-between min-h-[96px] active:scale-[0.98]`}
              >
                <div className="relative z-10 flex items-start justify-between">
                  <span className="font-display font-bold text-sm sm:text-base text-white tracking-tight group-hover:text-vasufy-primary transition-colors drop-shadow">
                    {lang.name}
                  </span>
                  <Globe className="w-4 h-4 text-white/40 group-hover:text-white/80 transition-colors" />
                </div>

                {lang.coverImage && (
                  <img
                    src={lang.coverImage}
                    alt={lang.name}
                    className="w-14 h-14 sm:w-16 sm:h-16 object-cover rounded-xl shadow-2xl absolute -bottom-1 -right-1 rotate-[18deg] group-hover:rotate-[8deg] group-hover:scale-110 transition-all duration-300 opacity-50 group-hover:opacity-80 pointer-events-none"
                    loading="lazy"
                  />
                )}

                <div className="relative z-10 flex items-center justify-between mt-2">
                  <span className="text-[10px] text-white/80 font-mono drop-shadow">
                    {lang.count > 0 ? `${lang.count} track${lang.count === 1 ? '' : 's'}` : 'Catalogue ready'}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-black/40 text-white/90 font-mono backdrop-blur-sm">
                    Explore
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Genre Categories Section */}
      {(selectedTag === 'All' || selectedTag === 'Genres') && (
        <section>
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div>
              <h3 className="font-display font-extrabold text-lg sm:text-xl text-white flex items-center gap-2">
                <Compass className="w-5 h-5 text-teal-400" />
                Browse by Genre
              </h3>
              <p className="text-[11px] sm:text-xs text-vasufy-subdued mt-0.5">
                Sonic styles & mood categories in the library
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3">
            {(genres.length > 0 ? genres : [
              { name: 'Ambient', count: 10 },
              { name: 'Electronic', count: 8 },
              { name: 'Lo-Fi', count: 3 },
              { name: 'Rock', count: 2 },
              { name: 'Pop', count: 2 },
              { name: 'R&B', count: 1 }
            ]).map((genre, idx) => (
              <div
                key={genre.name}
                onClick={() => setSelectedTag(genre.name)}
                className="relative aspect-[16/10] sm:aspect-square rounded-2xl bg-gradient-to-br from-vasufy-card to-vasufy-input p-3.5 sm:p-4 overflow-hidden cursor-pointer hover:border-vasufy-primary/60 border border-vasufy-border/50 transition-all duration-300 shadow-md group flex flex-col justify-between"
              >
                <div>
                  <h4 className="font-display font-black text-sm sm:text-lg text-white tracking-tight group-hover:text-vasufy-primary transition-colors">
                    {genre.name}
                  </h4>
                  <span className="text-[10px] text-vasufy-subdued font-mono">
                    {genre.count} {genre.count === 1 ? 'track' : 'tracks'}
                  </span>
                </div>

                <img
                  src={genre.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80'}
                  alt={genre.name}
                  className="w-14 h-14 sm:w-20 sm:h-20 object-cover rounded-xl shadow-2xl absolute -bottom-1 -right-2 rotate-[20deg] group-hover:rotate-[10deg] group-hover:scale-110 transition-all duration-300 opacity-80"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* New Releases Section */}
      {(selectedTag === 'All' || selectedTag === 'New Releases') && newReleases.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h3 className="font-display font-extrabold text-lg sm:text-xl text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              New Releases & Fresh Arrivals
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {newReleases.map(track => (
              <MusicCard key={track.id || track._id} item={track} type="track" />
            ))}
          </div>
        </section>
      )}

      {/* Curated Explore Channels */}
      {(selectedTag === 'All' || selectedTag === 'Charts') && (
        <section>
          <h3 className="font-display font-extrabold text-lg sm:text-xl text-white mb-3 sm:mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            Global Discovery Playlists
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
            {filteredPlaylists.map(playlist => (
              <MusicCard key={playlist.id || playlist._id} item={playlist} type="playlist" />
            ))}
          </div>
        </section>
      )}

      {/* Top Trending Singles Table */}
      {(selectedTag === 'All' || selectedTag === 'Charts') && (
        <section>
          <h3 className="font-display font-extrabold text-lg sm:text-xl text-white mb-3 sm:mb-4 flex items-center gap-2">
            <Disc className="w-5 h-5 text-cyan-400" />
            Chart Toppers (Full Stream)
          </h3>
          <div className="bg-vasufy-card/40 rounded-2xl p-2 border border-vasufy-border/40 space-y-1">
            {chartToppers.map((track, i) => (
              <TrackRow key={track.id || track._id} track={track} index={i} playlistContext={chartToppers} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
