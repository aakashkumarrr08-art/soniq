import React, { useState, useEffect, useCallback } from "react";
import {
  Compass,
  Search,
  Sparkles,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Play,
  Layers,
  Music,
  ArrowRight,
  ShieldCheck,
  Filter,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink
} from "lucide-react";
import { adminAPI } from "../../services/api";

export const HindiDiscoverySection = () => {
  const [statusData, setStatusData] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [discovering, setDiscovering] = useState(false);
  const [importing, setImporting] = useState(false);
  const [validating, setValidating] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [discoveryStats, setDiscoveryStats] = useState(null);
  const [validationResults, setValidationResults] = useState(null);
  const [importResult, setImportResult] = useState(null);

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const fetchStatus = useCallback(async () => {
    try {
      setLoadingStatus(true);
      const res = await adminAPI.getHindiDiscoveryStatus();
      if (res?.success) {
        setStatusData(res.data);
      }
    } catch (err) {
      console.error("Failed fetching Hindi discovery status:", err);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleDiscover = async (force = false) => {
    try {
      setDiscovering(true);
      setImportResult(null);
      const res = await adminAPI.discoverHindiCandidates({ forceRefresh: force, sampleSize: 2500 });
      if (res?.success) {
        setCandidates(res.data.candidates || []);
        setDiscoveryStats(res.data.stats || null);
        setPage(1);
        fetchStatus();
      }
    } catch (err) {
      console.error("Error discovering candidates:", err);
    } finally {
      setDiscovering(false);
    }
  };

  const handleValidateSample = async () => {
    if (candidates.length === 0) return;
    try {
      setValidating(true);
      const res = await adminAPI.validateHindiCandidatesSample({
        candidates: candidates.slice(0, 10),
        sampleLimit: 10
      });
      if (res?.success) {
        setValidationResults(res.data.results);
      }
    } catch (err) {
      console.error("Error validating sample streams:", err);
    } finally {
      setValidating(false);
    }
  };

  const handleImportBatch = async () => {
    if (candidates.length === 0) return;
    const confirm = window.confirm(
      `Ready to batch import up to ${statusData?.remainingGap || 1927} Hindi songs into MongoDB? This preserves all existing 2,047 records.`
    );
    if (!confirm) return;

    try {
      setImporting(true);
      const res = await adminAPI.importHindiCandidatesBatch({
        batchSize: statusData?.remainingGap || 1927,
        candidates
      });
      if (res?.success) {
        setImportResult(res.data);
        fetchStatus();
        setCandidates([]);
      }
    } catch (err) {
      console.error("Error during batch import:", err);
    } finally {
      setImporting(false);
    }
  };

  // Filter candidates
  const filteredCandidates = candidates.filter((item) => {
    if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchTitle = (item.title || "").toLowerCase().includes(q);
      const matchArtist = (item.artist || "").toLowerCase().includes(q);
      const matchAlbum = (item.albumTitle || "").toLowerCase().includes(q);
      if (!matchTitle && !matchArtist && !matchAlbum) return false;
    }
    return true;
  });

  const totalPages = Math.ceil(filteredCandidates.length / pageSize) || 1;
  const pagedCandidates = filteredCandidates.slice((page - 1) * pageSize, page * pageSize);

  const categories = [
    "all",
    "Bollywood Classics",
    "Romantic Hindi",
    "Sad Hindi",
    "Devotional",
    "Hindi Folk",
    "Hindi Pop",
    "Acoustic Hindi"
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-amber-500/10 via-vasufy-card to-vasufy-surface border border-amber-500/20 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <Compass className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-xl font-bold text-white tracking-wide flex items-center gap-2">
                  Hindi Music Catalogue Expansion Engine
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                    Target: 2,000 Songs
                  </span>
                </h2>
                <p className="text-xs text-vasufy-subdued">
                  Multi-provider genuine Hindi song discovery, cross-provider deduplication, and safe batch ingestion.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleDiscover(true)}
              disabled={discovering || importing}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-amber-500/20 disabled:opacity-50"
            >
              <Sparkles className={`w-4 h-4 ${discovering ? "animate-spin" : ""}`} />
              <span>{discovering ? "Discovering..." : "Run Hindi Discovery"}</span>
            </button>

            {candidates.length > 0 && (
              <>
                <button
                  onClick={handleValidateSample}
                  disabled={validating || importing}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-white text-xs font-semibold border border-vasufy-border transition-all disabled:opacity-50"
                >
                  <ShieldCheck className={`w-4 h-4 text-emerald-400 ${validating ? "animate-pulse" : ""}`} />
                  <span>{validating ? "Validating..." : "Validate Sample (10)"}</span>
                </button>

                <button
                  onClick={handleImportBatch}
                  disabled={importing || discovering}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-emerald-500/20 disabled:opacity-50"
                >
                  <ArrowRight className="w-4 h-4 stroke-[3]" />
                  <span>{importing ? "Importing..." : `Approve & Import Batch (${Math.min(candidates.length, statusData?.remainingGap || 1927)})`}</span>
                </button>
              </>
            )}

            <button
              onClick={fetchStatus}
              disabled={loadingStatus}
              className="p-2.5 rounded-xl bg-vasufy-card border border-vasufy-border text-vasufy-subdued hover:text-white transition-all"
              title="Refresh status"
            >
              <RefreshCw className={`w-4 h-4 ${loadingStatus ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Target Progress & Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-vasufy-card border border-vasufy-border/80">
          <div className="text-xs text-vasufy-subdued font-medium">Current Hindi in MongoDB</div>
          <div className="text-2xl font-black text-amber-400 mt-1">
            {statusData?.currentHindiInDb ?? 0}
            <span className="text-xs text-vasufy-subdued font-normal ml-1">/ 2,000 target</span>
          </div>
          <div className="w-full bg-vasufy-surface h-2 rounded-full overflow-hidden mt-2">
            <div
              className="bg-amber-400 h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, ((statusData?.currentHindiInDb || 0) / 2000) * 100)}%` }}
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-vasufy-card border border-vasufy-border/80">
          <div className="text-xs text-vasufy-subdued font-medium">Total Catalogue Size</div>
          <div className="text-2xl font-black text-white mt-1">
            {(statusData?.totalCatalogueSongs ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-400 mt-2 flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Preserved baseline (2,047)</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-vasufy-card border border-vasufy-border/80">
          <div className="text-xs text-vasufy-subdued font-medium">Remaining Gap to Target</div>
          <div className="text-2xl font-black text-purple-400 mt-1">
            {statusData?.remainingGap ?? 1927}
          </div>
          <div className="text-[11px] text-vasufy-subdued mt-2">
            {statusData?.targetReached ? "Target achieved!" : "Songs needed to reach 2,000"}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-vasufy-card border border-vasufy-border/80">
          <div className="text-xs text-vasufy-subdued font-medium">Discovered Candidates</div>
          <div className="text-2xl font-black text-sky-400 mt-1">
            {candidates.length > 0 ? candidates.length.toLocaleString() : (statusData?.discoveredInCache ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-vasufy-subdued mt-2">
            {candidates.length > 0 ? "Ready in preview buffer" : "Click 'Run Hindi Discovery' to fetch"}
          </div>
        </div>
      </div>

      {/* Import Notification Banner */}
      {importResult && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="font-bold">Batch Ingestion Completed Successfully!</p>
              <p className="text-xs text-emerald-200/80">
                Imported: <strong>{importResult.insertedCount}</strong> | Duplicates Skipped: <strong>{importResult.duplicateCount}</strong> | Total Hindi in MongoDB: <strong>{importResult.currentHindiInDb}</strong>
              </p>
            </div>
          </div>
          {importResult.targetReached && (
            <span className="px-3 py-1 rounded-full bg-emerald-500 text-black text-xs font-black uppercase tracking-wider">
              2,000 Target Reached
            </span>
          )}
        </div>
      )}

      {/* Validation Results Box */}
      {validationResults && validationResults.length > 0 && (
        <div className="p-4 rounded-xl bg-vasufy-card border border-vasufy-border text-xs space-y-2">
          <div className="font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Sample Stream Reachability Validation (10 Tracks)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {validationResults.map((r, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-vasufy-surface border border-vasufy-border/50 text-xs">
                <span className="truncate pr-2 text-white">{r.title}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.status === 'valid' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                  {r.status === 'valid' ? `HTTP ${r.httpStatus} Audio Stream` : r.error || 'Failed'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Candidate Filter & Search Bar */}
      {candidates.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none w-full md:w-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setCategoryFilter(cat);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                    categoryFilter === cat
                      ? "bg-amber-500 text-black font-bold shadow-sm"
                      : "bg-vasufy-card text-vasufy-subdued hover:text-white border border-vasufy-border/60"
                  }`}
                >
                  {cat === "all" ? `All Candidates (${candidates.length})` : cat}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 text-vasufy-subdued absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search candidates..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-vasufy-card border border-vasufy-border text-white placeholder-vasufy-subdued focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Table */}
          <div className="rounded-xl border border-vasufy-border overflow-hidden bg-vasufy-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-vasufy-surface/80 border-b border-vasufy-border text-vasufy-subdued uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Track</th>
                    <th className="py-3 px-4">Artist</th>
                    <th className="py-3 px-4">Album / Film</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Provider & License</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4 text-right">Stream</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vasufy-border/50">
                  {pagedCandidates.map((c, i) => (
                    <tr key={c.sourceTrackId || i} className="hover:bg-vasufy-cardHover transition-colors">
                      <td className="py-3 px-4 font-semibold text-white truncate max-w-[220px]">
                        {c.title}
                      </td>
                      <td className="py-3 px-4 text-vasufy-subdued truncate max-w-[150px]">
                        {c.artist}
                      </td>
                      <td className="py-3 px-4 text-vasufy-subdued truncate max-w-[160px]">
                        {c.albumTitle}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                          {c.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-vasufy-subdued">
                        <span className="text-[11px] text-vasufy-text">{c.providerName}</span>
                        <div className="text-[9px] text-emerald-400">Open Public Domain</div>
                      </td>
                      <td className="py-3 px-4 text-vasufy-subdued font-mono">
                        {c.durationFormatted}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <a
                          href={c.audioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Audio</span>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-vasufy-border/80 bg-vasufy-surface/40 text-xs text-vasufy-subdued">
              <div>
                Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, filteredCandidates.length)} of {filteredCandidates.length} candidate songs
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg bg-vasufy-card border border-vasufy-border hover:text-white disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-medium text-white px-1">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded-lg bg-vasufy-card border border-vasufy-border hover:text-white disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {candidates.length === 0 && !discovering && (
        <div className="p-12 rounded-2xl border border-dashed border-vasufy-border text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto">
            <Compass className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">No Discovery Candidates Loaded in Buffer</h3>
            <p className="text-xs text-vasufy-subdued max-w-md mx-auto">
              Click &quot;Run Hindi Discovery&quot; above to search legal open Hindi audio archives and label catalogs. You can preview, categorize, validate sample streams, and approve batch ingestion into MongoDB.
            </p>
          </div>
          <button
            onClick={() => handleDiscover(false)}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs uppercase tracking-wider transition-all"
          >
            Start Discovery Engine
          </button>
        </div>
      )}
    </div>
  );
};
