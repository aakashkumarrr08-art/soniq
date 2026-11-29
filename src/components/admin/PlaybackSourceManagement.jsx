import React, { useState, useEffect, useCallback } from "react";
import {
  Radio,
  Search,
  AlertTriangle,
  RefreshCw,
  Edit2,
  Disc3,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Layers,
  Sparkles,
} from "lucide-react";
import { adminAPI } from "../../services/api";
import { YouTubeIcon } from "../common/YouTubeIcon";

export const PlaybackSourceManagement = () => {
  const [sourcesData, setSourcesData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const limit = 20;

  // Validation in progress: Map of `${songId}_${source}` -> boolean
  const [validatingMap, setValidatingMap] = useState({});
  // Toggle in progress: Map of `${songId}_${source}` -> boolean
  const [togglingMap, setTogglingMap] = useState({});

  // Edit Modal State
  const [editingSong, setEditingSong] = useState(null);
  const [editForm, setEditForm] = useState({
    youtubeVideoId: "",
    audioUrl: "",
    youtubeEnabled: true,
    directAudioEnabled: true,
    preferredSource: "auto",
  });
  const [editSaving, setEditSaving] = useState(false);

  // Toast banner
  const [toast, setToast] = useState({ visible: false, message: "", type: "info" });
  const showToast = (message, type = "info") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast((prev) => ({ ...prev, visible: false })), 4000);
  };

  const loadSources = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.getPlaybackSources({
        page,
        limit,
        filter,
        search: searchTerm,
      });
      if (res?.data) {
        setSourcesData(res.data);
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || "Failed to load playback sources", "error");
    } finally {
      setLoading(false);
    }
  }, [page, filter, searchTerm]);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  // Handle Search Input
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadSources();
  };

  // Toggle Source Enable/Disable for a Track
  const handleToggleSource = async (song, sourceName) => {
    const key = `${song._id}_${sourceName}`;
    setTogglingMap((prev) => ({ ...prev, [key]: true }));

    const isYt = sourceName === "youtube";
    const currentEnabled = isYt
      ? song.playbackSources?.youtube?.enabled !== false
      : song.playbackSources?.directAudio?.enabled !== false;
    const newEnabled = !currentEnabled;

    try {
      const updatePayload = isYt
        ? { youtubeEnabled: newEnabled }
        : { directAudioEnabled: newEnabled };

      const res = await adminAPI.updatePlaybackSource(song._id, updatePayload);
      if (res?.data?.song) {
        setSourcesData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            songs: prev.songs.map((s) => (s._id === song._id ? res.data.song : s)),
          };
        });
        showToast(
          `${isYt ? "YouTube" : "Direct Audio"} source ${newEnabled ? "enabled" : "disabled"} for "${song.title}"`,
          "success"
        );
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update source", "error");
    } finally {
      setTogglingMap((prev) => ({ ...prev, [key]: false }));
    }
  };

  // Live Validate Source Reachability
  const handleValidateSource = async (song, sourceName) => {
    const key = `${song._id}_${sourceName}`;
    setValidatingMap((prev) => ({ ...prev, [key]: true }));

    try {
      const res = await adminAPI.validateSongSource(song._id, sourceName);
      if (res?.data) {
        const { valid, probe, errorMessage } = res.data;
        if (valid) {
          showToast(`✓ ${sourceName === "youtube" ? "YouTube Embed" : "Direct Audio Stream"} validated successfully!`, "success");
        } else {
          showToast(`⚠ Validation failed: ${errorMessage || probe?.message || "Source unreachable"}`, "warning");
        }
        // Refresh sources to update status badge
        loadSources();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Validation request failed", "error");
    } finally {
      setValidatingMap((prev) => ({ ...prev, [key]: false }));
    }
  };

  // Open Edit Modal
  const openEditModal = (song) => {
    setEditingSong(song);
    setEditForm({
      youtubeVideoId: song.youtubeVideoId || song.playbackSources?.youtube?.videoId || "",
      audioUrl: song.audioUrl || song.streamUrl || song.playbackSources?.directAudio?.audioUrl || "",
      youtubeEnabled: song.playbackSources?.youtube?.enabled !== false,
      directAudioEnabled: song.playbackSources?.directAudio?.enabled !== false,
      preferredSource: song.playbackSources?.preferredSource || "auto",
    });
  };

  // Save Edit Modal
  const handleSaveEdit = async () => {
    if (!editingSong) return;
    setEditSaving(true);
    try {
      const res = await adminAPI.updatePlaybackSource(editingSong._id, editForm);
      if (res?.data?.song) {
        showToast(`Playback sources configured for "${editingSong.title}"`, "success");
        setEditingSong(null);
        loadSources();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save playback sources", "error");
    } finally {
      setEditSaving(false);
    }
  };

  const stats = sourcesData?.statistics || {
    totalSongs: 0,
    youtubeAvailableCount: 0,
    directAudioAvailableCount: 0,
    bothAvailableCount: 0,
    neitherAvailableCount: 0,
  };

  return (
    <div className="space-y-6 select-none">
      {/* Toast Notification Banner */}
      {toast.visible && (
        <div
          className={`fixed top-20 right-6 z-50 px-4 py-3 rounded-xl border text-sm font-medium shadow-2xl backdrop-blur-md flex items-center gap-2.5 animate-fadeIn ${
            toast.type === "success"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-200"
              : toast.type === "warning"
              ? "bg-amber-950/90 border-amber-500/40 text-amber-200"
              : "bg-rose-950/90 border-rose-500/40 text-rose-200"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-6 bg-vasufy-surface/80 border border-vasufy-border/80 rounded-2xl backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <span className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <Radio className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold text-white tracking-tight">Playback Source Management</h2>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-400 border border-purple-500/30 font-mono">
              Dual Engine
            </span>
          </div>
          <p className="text-sm text-vasufy-subdued max-w-2xl">
            Inspect, validate, and control individual playback sources (Official YouTube IFrame Player & Direct HTML5 Audio)
            across the entire music catalogue without modifying global licensing policies.
          </p>
        </div>

        <button
          onClick={loadSources}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold border border-zinc-700 transition-all self-start md:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-purple-400" : ""}`} />
          <span>Refresh Sources</span>
        </button>
      </div>

      {/* Top Source Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-vasufy-subdued mb-1">
            <span>Total Catalogue</span>
            <Layers className="w-4 h-4 text-zinc-400" />
          </div>
          <div className="text-2xl font-black text-white">{stats.totalSongs}</div>
          <p className="text-[11px] text-zinc-500 mt-0.5">Authoritative records</p>
        </div>

        <div className="p-4 rounded-xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>YouTube Available</span>
            <YouTubeIcon className="w-4 h-4 fill-red-500" />
          </div>
          <div className="text-2xl font-black text-red-400">{stats.youtubeAvailableCount}</div>
          <p className="text-[11px] text-zinc-500 mt-0.5">Embed-enabled tracks</p>
        </div>

        <div className="p-4 rounded-xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>Direct Audio</span>
            <Disc3 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">{stats.directAudioAvailableCount}</div>
          <p className="text-[11px] text-zinc-500 mt-0.5">HTML5 CDN audio streams</p>
        </div>

        <div className="p-4 rounded-xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-purple-400 mb-1">
            <span>Both Sources (Dual)</span>
            <Sparkles className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-purple-400">{stats.bothAvailableCount}</div>
          <p className="text-[11px] text-zinc-500 mt-0.5">Simultaneously playable</p>
        </div>

        <div className="p-4 rounded-xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-amber-400 mb-1">
            <span>Neither Source</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400">{stats.neitherAvailableCount}</div>
          <p className="text-[11px] text-zinc-500 mt-0.5">Disabled or missing URL</p>
        </div>
      </div>

      {/* Filter Tabs and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: "all", label: "All Songs" },
            { id: "both", label: `Dual Source (${stats.bothAvailableCount})` },
            { id: "youtube_only", label: "YouTube Only" },
            { id: "direct_audio_only", label: "Direct Audio Only" },
            { id: "neither", label: "Neither Source" },
            { id: "disabled", label: "Source Disabled" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                filter === tab.id
                  ? "bg-purple-600 text-white shadow-md shadow-purple-500/20"
                  : "bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white border border-vasufy-border"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="relative min-w-[260px]">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search title, artist, video ID..."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-vasufy-card border border-vasufy-border text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500 transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>

      {/* Main Songs Table */}
      <div className="rounded-2xl border border-vasufy-border bg-vasufy-surface/60 overflow-hidden shadow-xl backdrop-blur-md">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-vasufy-border/80 bg-zinc-900/50 text-zinc-400 uppercase tracking-wider text-[10px] font-bold">
                <th className="py-3 px-4">Track Information</th>
                <th className="py-3 px-4">YouTube Source</th>
                <th className="py-3 px-4">Direct Audio Source</th>
                <th className="py-3 px-4">Dual Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vasufy-border/50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-zinc-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-purple-400" />
                    <span>Loading playback source details...</span>
                  </td>
                </tr>
              ) : sourcesData?.songs?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-zinc-500">
                    No songs matching filter "{filter}".
                  </td>
                </tr>
              ) : (
                sourcesData?.songs?.map((song) => {
                  const sources = song.availableSources || {};
                  const ytVideoId = song.youtubeVideoId || song.playbackSources?.youtube?.videoId;
                  const ytEnabled = song.playbackSources?.youtube?.enabled !== false;
                  const ytStatus = song.playbackSources?.youtube?.status || (sources.youtube ? "available" : "unavailable");

                  const audioUrl = song.audioUrl || song.streamUrl || song.playbackSources?.directAudio?.audioUrl;
                  const audioEnabled = song.playbackSources?.directAudio?.enabled !== false;
                  const audioStatus = song.playbackSources?.directAudio?.status || (sources.directAudio ? "available" : "unavailable");

                  const isYtValidating = validatingMap[`${song._id}_youtube`];
                  const isAudioValidating = validatingMap[`${song._id}_direct_audio`];

                  const isYtToggling = togglingMap[`${song._id}_youtube`];
                  const isAudioToggling = togglingMap[`${song._id}_direct_audio`];

                  return (
                    <tr key={song._id} className="hover:bg-zinc-800/30 transition-colors">
                      {/* Track Info */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[200px] max-w-[280px]">
                          <img
                            src={song.coverImage || "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=150&q=80"}
                            alt={song.title}
                            className="w-10 h-10 rounded-lg object-cover bg-zinc-800 shrink-0 shadow-sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-white truncate text-xs">{song.title}</p>
                            <p className="text-zinc-400 truncate text-[11px]">{song.artist}</p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] text-zinc-500 uppercase tracking-wider">{song.language}</span>
                              <span className="text-zinc-600">•</span>
                              <span className="text-[10px] text-zinc-500">{song.durationFormatted || "0:00"}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* YouTube Source Column */}
                      <td className="py-3 px-4">
                        <div className="space-y-1.5 min-w-[170px]">
                          {ytVideoId ? (
                            <div className="flex items-center gap-2">
                              <a
                                href={`https://www.youtube.com/watch?v=${ytVideoId}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] bg-red-950/60 text-red-400 border border-red-500/30 hover:bg-red-900/60 transition-colors"
                              >
                                <YouTubeIcon className="w-2.5 h-2.5 fill-current shrink-0" />
                                <span>{ytVideoId}</span>
                                <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-60" />
                              </a>

                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                  !ytEnabled
                                    ? "bg-zinc-800 text-zinc-400 border border-zinc-700"
                                    : ytStatus === "available"
                                    ? "bg-emerald-950/60 text-emerald-400 border border-emerald-500/30"
                                    : "bg-rose-950/60 text-rose-400 border border-rose-500/30"
                                }`}
                              >
                                {!ytEnabled ? "Disabled" : ytStatus === "available" ? "Active" : "Error"}
                              </span>
                            </div>
                          ) : (
                            <span className="text-zinc-500 text-[11px] italic">No YouTube ID attached</span>
                          )}

                          {/* YouTube Controls */}
                          {ytVideoId && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isYtToggling}
                                onClick={() => handleToggleSource(song, "youtube")}
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                                  ytEnabled
                                    ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                                    : "bg-emerald-600 hover:bg-emerald-500 text-white"
                                }`}
                              >
                                {isYtToggling ? "..." : ytEnabled ? "Disable" : "Enable"}
                              </button>

                              <button
                                type="button"
                                disabled={isYtValidating}
                                onClick={() => handleValidateSource(song, "youtube")}
                                className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition-all cursor-pointer"
                              >
                                <RefreshCw className={`w-2.5 h-2.5 ${isYtValidating ? "animate-spin text-purple-400" : ""}`} />
                                <span>{isYtValidating ? "Checking" : "Validate"}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Direct Audio Source Column */}
                      <td className="py-3 px-4">
                        <div className="space-y-1.5 min-w-[170px]">
                          {audioUrl ? (
                            <div className="flex items-center gap-2">
                              <span
                                title={audioUrl}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 max-w-[120px] truncate"
                              >
                                <Disc3 className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{audioUrl.split("/").pop() || "audio.mp3"}</span>
                              </span>

                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                  !audioEnabled
                                    ? "bg-zinc-800 text-zinc-400 border border-zinc-700"
                                    : audioStatus === "available"
                                    ? "bg-emerald-950/60 text-emerald-400 border border-emerald-500/30"
                                    : "bg-rose-950/60 text-rose-400 border border-rose-500/30"
                                }`}
                              >
                                {!audioEnabled ? "Disabled" : audioStatus === "available" ? "Active" : "Error"}
                              </span>
                            </div>
                          ) : (
                            <span className="text-zinc-500 text-[11px] italic">No Direct Audio URL</span>
                          )}

                          {/* Audio Controls */}
                          {audioUrl && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isAudioToggling}
                                onClick={() => handleToggleSource(song, "direct_audio")}
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                                  audioEnabled
                                    ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                                    : "bg-emerald-600 hover:bg-emerald-500 text-white"
                                }`}
                              >
                                {isAudioToggling ? "..." : audioEnabled ? "Disable" : "Enable"}
                              </button>

                              <button
                                type="button"
                                disabled={isAudioValidating}
                                onClick={() => handleValidateSource(song, "direct_audio")}
                                className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition-all cursor-pointer"
                              >
                                <RefreshCw className={`w-2.5 h-2.5 ${isAudioValidating ? "animate-spin text-purple-400" : ""}`} />
                                <span>{isAudioValidating ? "Checking" : "Validate"}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Dual Status Column */}
                      <td className="py-3 px-4">
                        {sources.both ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40">
                            <Sparkles className="w-3 h-3 text-purple-400" />
                            Dual Source
                          </span>
                        ) : sources.youtube ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-950/60 text-red-400 border border-red-500/30">
                            <YouTubeIcon className="w-2.5 h-2.5 fill-current" />
                            YouTube Only
                          </span>
                        ) : sources.directAudio ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 font-mono">
                            <Disc3 className="w-2.5 h-2.5" />
                            Audio Only
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-950/60 text-amber-300 border border-amber-500/30">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            Neither
                          </span>
                        )}
                      </td>

                      {/* Action Button */}
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(song)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-purple-600 text-zinc-300 hover:text-white border border-zinc-700 hover:border-purple-500 transition-all cursor-pointer font-semibold"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Configure</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-vasufy-border/80 flex items-center justify-between text-xs text-zinc-400">
          <div>
            Showing{" "}
            <span className="font-bold text-white">
              {sourcesData?.songs?.length || 0}
            </span>{" "}
            of{" "}
            <span className="font-bold text-white">
              {sourcesData?.pagination?.total || 0}
            </span>{" "}
            songs
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:hover:bg-zinc-800 text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-zinc-300 px-2">
              Page {page} of {sourcesData?.pagination?.pages || 1}
            </span>
            <button
              disabled={page >= (sourcesData?.pagination?.pages || 1)}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:hover:bg-zinc-800 text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Playback Source Modal */}
      {editingSong && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-vasufy-surface border border-vasufy-border p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-vasufy-border/80">
              <div>
                <h3 className="text-base font-bold text-white">Configure Playback Sources</h3>
                <p className="text-xs text-vasufy-subdued truncate max-w-sm">
                  {editingSong.title} — {editingSong.artist}
                </p>
              </div>
              <button
                onClick={() => setEditingSong(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* YouTube Video ID Section */}
              <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-red-400 flex items-center gap-1.5">
                    <YouTubeIcon className="w-3.5 h-3.5 fill-current" />
                    <span>Official YouTube Video ID</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.youtubeEnabled}
                      onChange={(e) => setEditForm((f) => ({ ...f, youtubeEnabled: e.target.checked }))}
                      className="rounded accent-red-500"
                    />
                    <span>Enabled</span>
                  </label>
                </div>
                <input
                  type="text"
                  maxLength={11}
                  value={editForm.youtubeVideoId}
                  onChange={(e) => setEditForm((f) => ({ ...f, youtubeVideoId: e.target.value }))}
                  placeholder="e.g. Umqb9KENgmk (11 characters)"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-red-500"
                />
                <p className="text-[11px] text-zinc-500">
                  Must be a valid 11-character video ID from an official label release with external embedding enabled.
                </p>
              </div>

              {/* Direct Audio URL Section */}
              <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-emerald-400 flex items-center gap-1.5">
                    <Disc3 className="w-3.5 h-3.5" />
                    <span>Direct Audio Stream URL</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.directAudioEnabled}
                      onChange={(e) => setEditForm((f) => ({ ...f, directAudioEnabled: e.target.checked }))}
                      className="rounded accent-emerald-500"
                    />
                    <span>Enabled</span>
                  </label>
                </div>
                <input
                  type="text"
                  value={editForm.audioUrl}
                  onChange={(e) => setEditForm((f) => ({ ...f, audioUrl: e.target.value }))}
                  placeholder="https://cdn.example.com/audio/track.mp3"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-zinc-500">
                  Authorized direct MP3 / FLAC / AAC audio stream URL.
                </p>
              </div>

              {/* Preferred Playback Source */}
              <div>
                <label className="font-bold text-zinc-300 block mb-1">Preferred Playback Source</label>
                <select
                  value={editForm.preferredSource}
                  onChange={(e) => setEditForm((f) => ({ ...f, preferredSource: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="auto">Auto (Adaptive based on availability)</option>
                  <option value="youtube">YouTube Official Player</option>
                  <option value="direct_audio">Direct Audio Player</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-vasufy-border/80">
              <button
                type="button"
                onClick={() => setEditingSong(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold cursor-pointer text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={editSaving}
                onClick={handleSaveEdit}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold cursor-pointer text-xs transition-all shadow-md shadow-purple-500/20"
              >
                {editSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{editSaving ? "Saving..." : "Save Sources"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
