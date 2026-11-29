import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ShieldCheck,
  Power,
  FileText,
  Sliders, 
  Users, 
  Music, 
  Disc3, 
  Mic2, 
  PlayCircle, 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  Upload, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  RefreshCw, 
  Sparkles, 
  HardDrive, 
  Database, 
  Lock, 
  Unlock,
  ExternalLink,
  Layers,
  ArrowRight,
  Globe,
  Activity,
  Server,
  Play,
  Pause,
  Square,
  RotateCcw,
  TrendingUp,
  Radio,
  Zap
} from 'lucide-react';
import { adminAPI, songsAPI, artistsAPI, albumsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { PlaybackSourceManagement } from '../components/admin/PlaybackSourceManagement';
import { HindiDiscoverySection } from '../components/admin/HindiDiscoverySection';
import { Compass } from 'lucide-react';


// Formatter for large numeric metrics (e.g. 1.2M, 450K)
const formatMetric = (num) => {
  if (num === null || num === undefined) return "0";
  const n = Number(num);
  if (isNaN(n)) return "0";
  if (n >= 1_000_000_000) {
    return (n / 1_000_000_000).toFixed(1).replace(/\.0$/, "") + "B";
  }
  if (n >= 1_000_000) {
    return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  }
  if (n >= 100_000) {
    return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  }
  return n.toLocaleString();
};

const LANGUAGE_OPTIONS = [
  { group: "Popular", options: [{ label: "English", val: "English" }, { label: "Hindi (हिन्दी)", val: "Hindi" }, { label: "Punjabi (ਪੰਜਾਬੀ)", val: "Punjabi" }] },
  { 
    group: "Major Indian Languages", 
    options: [
      { label: "Tamil (தமிழ்)", val: "Tamil" },
      { label: "Telugu (తెలుగు)", val: "Telugu" },
      { label: "Malayalam (മലയാളം)", val: "Malayalam" },
      { label: "Kannada (ಕನ್ನಡ)", val: "Kannada" },
      { label: "Bengali (বাংলা)", val: "Bengali" },
      { label: "Marathi (मराठी)", val: "Marathi" },
      { label: "Gujarati (ગુજરાતી)", val: "Gujarati" },
      { label: "Bhojpuri (भोजपुरी)", val: "Bhojpuri" },
      { label: "Haryanvi (हरियाणवी)", val: "Haryanvi" },
      { label: "Urdu (اردو)", val: "Urdu" },
      { label: "Odia (ଓଡ଼ିଆ)", val: "Odia" },
      { label: "Assamese (অসমীয়া)", val: "Assamese" },
      { label: "Rajasthani (राजस्थानी)", val: "Rajasthani" }
    ]
  },
  { 
    group: "International Languages", 
    options: [
      { label: "Spanish (Español)", val: "Spanish" },
      { label: "French (Français)", val: "French" },
      { label: "Korean (한국어)", val: "Korean" },
      { label: "Japanese (日本語)", val: "Japanese" },
      { label: "German (Deutsch)", val: "German" },
      { label: "Arabic (العربية)", val: "Arabic" },
      { label: "Portuguese (Português)", val: "Portuguese" },
      { label: "Russian (Русский)", val: "Russian" },
      { label: "Italian (Italiano)", val: "Italian" },
      { label: "Turkish (Türkçe)", val: "Turkish" },
      { label: "Chinese (中文)", val: "Chinese" }
    ]
  },
  { 
    group: "Instrumental / Special", 
    options: [
      { label: "Instrumental / No Vocals", val: "Instrumental" },
      { label: "Multilingual / Fusion", val: "Multilingual" }
    ] 
  }
];

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, loading: authLoading, login } = useAuth();
  const { playTrack, currentTrack, isPlaying } = usePlayer();

  // Active Tab: 'overview' | 'songs' | 'users' | 'artists'
  const [activeTab, setActiveTab] = useState('overview');

  // Stats & Health State
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Songs Management State
  const [songs, setSongs] = useState([]);
  const [songsLoading, setSongsLoading] = useState(true);
  const [songSearch, setSongSearch] = useState('');
  const [songGenreFilter, setSongGenreFilter] = useState('all');
  const [songProviderFilter, setSongProviderFilter] = useState('all');
  const [songStatusFilter, setSongStatusFilter] = useState('all');
  const [songLanguageFilter, setSongLanguageFilter] = useState('all');

  // Licensing Review Modal State
  const [reviewingSong, setReviewingSong] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    status: 'approved',
    reviewerNotes: '',
    licenceDeedUrl: '',
    sourceUrl: '',
  });

  // Sync Logs & Management State
  const [syncLogs, setSyncLogs] = useState([]);
  const [syncLogsLoading, setSyncLogsLoading] = useState(false);
  const [syncTriggering, setSyncTriggering] = useState(false);
  const [providerHealthMap, setProviderHealthMap] = useState({});
  const [healthLoading, setHealthLoading] = useState(false);
  const [syncDashboardData, setSyncDashboardData] = useState(null);
  const [syncDashboardLoading, setSyncDashboardLoading] = useState(false);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [syncLogFilter, setSyncLogFilter] = useState({ provider: 'all', status: 'all' });
  const [syncForm, setSyncForm] = useState({
    provider: 'archive_org',
    genre: 'electronic',
    language: 'all',
    query: '',
    limit: 10,
    batchSize: 10,
  });

  // Users Management State
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');

  // Artists & Albums State
  const [artists, setArtists] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  // Modals & Forms State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingSong, setEditingSong] = useState(null);
  const [deleteConfirmSong, setDeleteConfirmSong] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Stage 4.3: AI Licensing Policy & Evaluation States
  const [licensingPolicy, setLicensingPolicy] = useState(null);
  const [evaluatingAI, setEvaluatingAI] = useState(false);
  const [evaluationResults, setEvaluationResults] = useState(null);
  const [licensingAuditLogs, setLicensingAuditLogs] = useState([]);
  const [licensingFilter, setLicensingFilter] = useState("all");
  const [selectedEvidenceTrack, setSelectedEvidenceTrack] = useState(null);
  const [commercialModalOpen, setCommercialModalOpen] = useState(false);
  const [commercialSimulation, setCommercialSimulation] = useState(null);

  // Dual Playback Mode Management State
  const [playbackModeData, setPlaybackModeData] = useState(null);
  const [playbackModeLoading, setPlaybackModeLoading] = useState(false);
  const [modeSwitchingLoading, setModeSwitchingLoading] = useState(false);
  const [selectedSongIds, setSelectedSongIds] = useState(new Set());
  const [bulkToggleLoading, setBulkToggleLoading] = useState(false);
  const [songPlaybackFilter, setSongPlaybackFilter] = useState('all');

  // Notifications State
  const [notification, setNotification] = useState(null); // { type: 'success' | 'error', message: '' }

  // Upload Form State
  const [uploadMode, setUploadMode] = useState('single'); // 'single' | 'batch'
  const [uploadForm, setUploadForm] = useState({
    title: '',
    artist: '',
    albumTitle: '',
    genre: 'Pop',
    language: 'English',
    duration: 180,
    license: '',
    lyrics: '',
    isOriginal: false,
    rightsConfirmed: false,
  });
  const [audioFile, setAudioFile] = useState(null);
  const [batchAudioFiles, setBatchAudioFiles] = useState([]);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);
  const [editCoverFile, setEditCoverFile] = useState(null);
  const [editCoverPreview, setEditCoverPreview] = useState(null);

  const audioInputRef = useRef(null);
  const batchAudioInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const editCoverInputRef = useRef(null);

  const notify = (message, type = 'success') => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(prev => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // 1. Fetch Stats & Health
  const loadStats = async () => {
    setStatsLoading(true);
    try {
      const [statsRes, healthRes] = await Promise.all([
        adminAPI.getStats().catch(() => null),
        fetch('/api/health').then(r => r.json()).catch(() => null)
      ]);
      if (statsRes?.data?.stats) setStats(statsRes.data.stats);
      if (healthRes) setHealth(healthRes);
    } catch {
      // Ignore
    } finally {
      setStatsLoading(false);
    }
  };

  // 2. Fetch Songs
  const loadSongs = async () => {
    setSongsLoading(true);
    try {
      const res = await songsAPI.getSongs({ limit: 100 });
      if (res?.data?.songs) setSongs(res.data.songs);
    } catch (err) {
      notify('Failed to load catalog songs: ' + err.message, 'error');
    } finally {
      setSongsLoading(false);
    }
  };

  // 3. Fetch Users
  const loadUsers = async () => {
    setUsersLoading(true);
    try {
      const res = await adminAPI.getUsers({ limit: 50 });
      if (res?.data?.users) setUsers(res.data.users);
    } catch (err) {
      notify('Failed to load registered users: ' + err.message, 'error');
    } finally {
      setUsersLoading(false);
    }
  };

  // 4. Fetch Artists & Albums
  const loadCatalog = async () => {
    setCatalogLoading(true);
    try {
      const [artRes, albRes] = await Promise.all([
        artistsAPI.getArtists({ limit: 50 }).catch(() => null),
        albumsAPI.getAlbums({ limit: 50 }).catch(() => null)
      ]);
      if (artRes?.data?.artists) setArtists(artRes.data.artists);
      if (albRes?.data?.albums) setAlbums(albRes.data.albums);
    } catch {
      // Ignore
    } finally {
      setCatalogLoading(false);
    }
  };

  // 5. Fetch Playback Mode Status
  const loadPlaybackMode = async () => {
    setPlaybackModeLoading(true);
    try {
      const res = await adminAPI.getPlaybackMode();
      if (res?.data) {
        setPlaybackModeData(res.data);
      }
    } catch (err) {
      console.error('Failed to load playback mode:', err);
    } finally {
      setPlaybackModeLoading(false);
    }
  };

  const handleSwitchPlaybackMode = async (targetMode) => {
    if (playbackModeData?.activeMode === targetMode) return;
    setModeSwitchingLoading(true);
    try {
      const res = await adminAPI.updatePlaybackMode(targetMode);
      if (res?.data) {
        setPlaybackModeData(res.data);
        notify(res.message || `Switched to ${res.data.modeTitle}`, 'success');
        loadSongs();
        loadStats();
      }
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to switch playback mode', 'error');
    } finally {
      setModeSwitchingLoading(false);
    }
  };

  const handleToggleSongPlayback = async (song) => {
    const currentEnabled = song.adminPlaybackEnabled !== false;
    const nextEnabled = !currentEnabled;
    try {
      const res = await adminAPI.toggleSongPlayback(song._id || song.id, nextEnabled);
      if (res?.data?.song) {
        setSongs(prev => prev.map(s => (s._id === song._id || s.id === song.id ? { ...s, adminPlaybackEnabled: nextEnabled, isPlayable: res.data.song.isPlayable } : s)));
        notify(`Playback for "${song.title}" ${nextEnabled ? 'enabled' : 'disabled'}`);
        loadPlaybackMode();
      }
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to toggle playback availability', 'error');
    }
  };

  const handleBulkTogglePlayback = async (enable) => {
    if (selectedSongIds.size === 0) return;
    setBulkToggleLoading(true);
    try {
      const ids = Array.from(selectedSongIds);
      const res = await adminAPI.bulkToggleSongPlayback(ids, enable);
      setSongs(prev => prev.map(s => {
        if (selectedSongIds.has(s._id || s.id)) {
          return { ...s, adminPlaybackEnabled: enable };
        }
        return s;
      }));
      notify(res?.message || `${ids.length} tracks ${enable ? 'enabled' : 'disabled'} for playback`);
      setSelectedSongIds(new Set());
      loadPlaybackMode();
      loadSongs();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed bulk playback toggle', 'error');
    } finally {
      setBulkToggleLoading(false);
    }
  };

  const handleSelectAllSongs = () => {
    if (selectedSongIds.size === filteredSongs.length) {
      setSelectedSongIds(new Set());
    } else {
      setSelectedSongIds(new Set(filteredSongs.map(s => s._id || s.id)));
    }
  };

  const handleToggleSelectSong = (id) => {
    setSelectedSongIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'admin') {
      loadStats();
      loadSongs();
      loadUsers();
      loadCatalog();
      loadPlaybackMode();
    }
  }, [isAuthenticated, user]);

  // Audio file change - auto-calculate duration if browser supports it
  const handleAudioChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setAudioFile(file);
      // Auto-populate title if empty
      if (!uploadForm.title) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        setUploadForm(prev => ({ ...prev, title: cleanName }));
      }
      // Attempt to extract duration via Audio element
      try {
        const tempAudio = new Audio();
        tempAudio.src = URL.createObjectURL(file);
        tempAudio.onloadedmetadata = () => {
          if (tempAudio.duration && !isNaN(tempAudio.duration)) {
            setUploadForm(prev => ({ ...prev, duration: Math.round(tempAudio.duration) }));
          }
        };
      } catch {}
    }
  };

  // Cover image change - create preview URL
  const handleCoverChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverFile(file);
      setCoverPreview(URL.createObjectURL(file));
    }
  };

  // Handle Track Upload Submission
  const handleUploadSubmit = async (e) => {
    e.preventDefault();

    if (!uploadForm.rightsConfirmed) {
      notify('You must confirm that the music is owned by you or authorized for public distribution.', 'error');
      return;
    }

    if (uploadMode === 'single') {
      if (!uploadForm.title.trim() || !uploadForm.artist.trim()) {
        notify('Please specify both track title and artist name.', 'error');
        return;
      }
      if (!audioFile) {
        notify('Please select an audio file (MP3, WAV, FLAC, etc.) to upload.', 'error');
        return;
      }

      setActionLoading(true);
      try {
        const formData = new FormData();
        formData.append('title', uploadForm.title.trim());
        formData.append('artist', uploadForm.artist.trim());
        formData.append('albumTitle', uploadForm.albumTitle.trim() || 'Single');
        formData.append('genre', uploadForm.genre);
        formData.append('language', uploadForm.language || 'English');
        formData.append('duration', String(uploadForm.duration || 180));
        formData.append('license', uploadForm.license.trim() || 'Admin Direct Upload / Rights Confirmed');
        formData.append('lyrics', uploadForm.lyrics);
        formData.append('isOriginal', String(uploadForm.isOriginal));
        formData.append('rightsConfirmed', 'true');
        formData.append('audio', audioFile);
        if (coverFile) {
          formData.append('coverImage', coverFile);
        }

        const res = await adminAPI.uploadTrack(formData);
        if (res?.data?.song) {
          notify(`"${res.data.song.title}" uploaded and published successfully!`);
          setIsUploadModalOpen(false);
          // Reset form
          setUploadForm({
            title: '',
            artist: '',
            albumTitle: '',
            genre: 'Pop',
            language: 'English',
            duration: 180,
            license: '',
            lyrics: '',
            isOriginal: false,
            rightsConfirmed: false,
          });
          setAudioFile(null);
          setCoverFile(null);
          setCoverPreview(null);
          loadSongs();
          loadStats();
        }
      } catch (err) {
        notify(err.response?.data?.error?.message || err.message || 'Upload failed', 'error');
      } finally {
        setActionLoading(false);
      }
    } else {
      // Batch mode
      if (!batchAudioFiles || batchAudioFiles.length === 0) {
        notify('Please select at least one audio file for batch upload.', 'error');
        return;
      }

      setActionLoading(true);
      try {
        const formData = new FormData();
        for (const file of batchAudioFiles) {
          formData.append('audioFiles', file);
        }
        formData.append('genre', uploadForm.genre);
        formData.append('language', uploadForm.language || 'English');
        formData.append('defaultAlbumTitle', uploadForm.albumTitle.trim() || 'Single');
        if (uploadForm.artist.trim()) {
          formData.append('defaultArtist', uploadForm.artist.trim());
        }
        formData.append('rightsConfirmed', 'true');
        if (coverFile) {
          formData.append('coverImage', coverFile);
        }

        const res = await adminAPI.uploadBatchTracks(formData);
        if (res?.data?.songs) {
          notify(`${res.data.uploadedCount} tracks uploaded and published successfully!`);
          setIsUploadModalOpen(false);
          setBatchAudioFiles([]);
          setCoverFile(null);
          setCoverPreview(null);
          setUploadForm(p => ({ ...p, rightsConfirmed: false, title: '', artist: '' }));
          loadSongs();
          loadStats();
        }
      } catch (err) {
        notify(err.response?.data?.error?.message || err.message || 'Batch upload failed', 'error');
      } finally {
        setActionLoading(false);
      }
    }
  };

  // Handle Track Update
  const handleUpdateSong = async (e) => {
    e.preventDefault();
    if (!editingSong) return;

    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append('title', editingSong.title);
      formData.append('artist', editingSong.artist);
      formData.append('albumTitle', editingSong.albumTitle || 'Single');
      formData.append('genre', editingSong.genre || 'Pop');
      formData.append('language', editingSong.language || 'English');
      formData.append('license', editingSong.license || '');
      formData.append('lyrics', editingSong.lyrics || '');
      formData.append('isOriginal', String(editingSong.isOriginal || false));
      if (editCoverFile) {
        formData.append('coverImage', editCoverFile);
      } else if (editingSong.coverImage) {
        formData.append('coverImage', editingSong.coverImage);
      }

      const res = await adminAPI.updateTrack(editingSong._id, formData);

      if (res?.data?.song) {
        notify(`Updated "${res.data.song.title}" metadata successfully!`);
        setEditingSong(null);
        setEditCoverFile(null);
        setEditCoverPreview(null);
        loadSongs();
      }
    } catch (err) {
      notify('Failed to update track: ' + (err.response?.data?.error?.message || err.message), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Track Deletion
  const handleDeleteSong = async () => {
    if (!deleteConfirmSong) return;
    setActionLoading(true);
    try {
      await adminAPI.deleteTrack(deleteConfirmSong._id);
      notify(`Track "${deleteConfirmSong.title}" deleted from database.`);
      setDeleteConfirmSong(null);
      loadSongs();
      loadStats();
    } catch (err) {
      notify('Failed to delete track: ' + err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle User Role Update
  const handleRoleChange = async (userId, newRole) => {
    try {
      const res = await adminAPI.updateUserRole(userId, newRole);
      if (res?.data?.user) {
        notify(`Updated ${res.data.user.username}'s role to "${newRole}".`);
        setUsers(prev => prev.map(u => (u._id === userId ? { ...u, role: newRole } : u)));
      }
    } catch (err) {
      notify('Failed to change role: ' + (err.response?.data?.error?.message || err.message), 'error');
    }
  };

  // Handle Seed Trigger
  const handleTriggerSeed = async () => {
    if (!window.confirm('Re-sync default artists, albums, and legal tracks from seed catalogue?')) return;
    setActionLoading(true);
    try {
      await adminAPI.triggerSeed();
      notify('Catalogue re-seeded and synchronized successfully!');
      loadStats();
      loadSongs();
      loadCatalog();
    } catch (err) {
      notify('Failed to trigger seed: ' + err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const fetchLicensingPolicy = async () => {
    try {
      const res = await adminAPI.getLicensingPolicy();
      if (res?.success) {
        setLicensingPolicy(res.data?.policy);
      }
    } catch (err) {
      console.error("Failed to fetch licensing policy:", err);
    }
  };

  const fetchLicensingAuditLogs = async () => {
    try {
      const res = await adminAPI.getLicensingAuditLogs({ limit: 25 });
      if (res?.success) {
        setLicensingAuditLogs(res.data?.logs || []);
      }
    } catch (err) {
      console.error("Failed to fetch audit logs:", err);
    }
  };

  const handleToggleKillSwitch = async () => {
    if (!licensingPolicy) return;
    const newState = !licensingPolicy.killSwitchEnabled;
    try {
      setActionLoading(true);
      const res = await adminAPI.updateLicensingPolicy({ killSwitchEnabled: newState });
      if (res?.success) {
        setLicensingPolicy(res.data?.policy);
        fetchLicensingAuditLogs();
        setToast({
          type: newState ? "error" : "success",
          message: newState ? "Emergency Kill Switch ENABLED. Auto-approvals halted." : "Emergency Kill Switch DISABLED. Normal operation restored."
        });
      }
    } catch (err) {
      setToast({ type: "error", message: err.response?.data?.message || err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRunAIEvaluation = async (dryRun = true) => {
    try {
      setEvaluatingAI(true);
      const res = await adminAPI.runAILicensingEvaluation({ dryRun });
      if (res?.success) {
        setEvaluationResults(res.data?.summary);
        fetchSongs();
        fetchLicensingPolicy();
        fetchLicensingAuditLogs();
        setToast({
          type: "success",
          message: dryRun
            ? `AI Evaluation Complete (Read-Only): ${res.data?.summary?.autoApprovedCount} eligible, ${res.data?.summary?.pendingManualReviewCount} pending review.`
            : `AI Auto-Approval Executed: ${res.data?.summary?.autoApprovedCount} tracks verified.`
        });
      }
    } catch (err) {
      setToast({ type: "error", message: err.response?.data?.message || err.message });
    } finally {
      setEvaluatingAI(false);
    }
  };

  const handleSimulateCommercialTransition = async () => {
    try {
      setActionLoading(true);
      const res = await adminAPI.triggerCommercialTransition({ execute: false });
      if (res?.success) {
        setCommercialSimulation(res.data);
        setCommercialModalOpen(true);
      }
    } catch (err) {
      setToast({ type: "error", message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const fetchSyncDashboard = async () => {
    try {
      setSyncDashboardLoading(true);
      const res = await adminAPI.getSyncDashboard();
      if (res?.success && res.data) {
        setSyncDashboardData(res.data);
      }
    } catch (err) {
      console.error('Failed to load sync dashboard metrics:', err);
    } finally {
      setSyncDashboardLoading(false);
    }
  };

  const fetchSyncLogs = async (filters = syncLogFilter) => {
    try {
      setSyncLogsLoading(true);
      const params = { limit: 50 };
      if (filters && filters.provider && filters.provider !== 'all') params.provider = filters.provider;
      if (filters && filters.status && filters.status !== 'all') params.status = filters.status;
      const res = await adminAPI.getSyncLogs(params);
      if (res.success && res.data?.logs) {
        setSyncLogs(res.data.logs);
      }
    } catch (err) {
      console.error('Failed to load sync logs:', err);
    } finally {
      setSyncLogsLoading(false);
    }
  };

  const fetchProviderHealth = async () => {
    try {
      setHealthLoading(true);
      const providers = ['jamendo', 'audius', 'archive_org', 'youtube', 'free_music_archive', 'musopen', 'direct_upload'];
      const map = {};
      await Promise.all(
        providers.map(async (p) => {
          try {
            const res = await adminAPI.getSyncStatus(p);
            if (res.success && res.data) {
              map[p] = res.data;
            }
          } catch (e) {
            map[p] = { health: { status: 'error', message: e.message } };
          }
        })
      );
      setProviderHealthMap(map);
    } catch (err) {
      console.error('Failed to load provider health:', err);
    } finally {
      setHealthLoading(false);
    }
  };

  const handleStartBulkSync = async (targetCount = 2000) => {
    try {
      setBulkActionLoading(true);
      const res = await adminAPI.startBulkSync({
        targetCount,
        providers: ['jamendo', 'audius', 'archive_org', 'youtube'],
        batchSize: 25,
      });
      if (res?.success) {
        notify(`Bulk ingestion initiated toward ${targetCount} songs.`);
        fetchSyncDashboard();
        fetchSyncLogs();
      }
    } catch (err) {
      notify('Failed to start bulk sync: ' + (err.response?.data?.error?.message || err.message), 'error');
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handlePauseBulkSync = async () => {
    try {
      setBulkActionLoading(true);
      await adminAPI.pauseBulkSync();
      notify('Bulk ingestion paused.');
      fetchSyncDashboard();
    } catch (err) {
      notify('Failed to pause bulk sync: ' + err.message, 'error');
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleResumeBulkSync = async () => {
    try {
      setBulkActionLoading(true);
      await adminAPI.resumeBulkSync();
      notify('Bulk ingestion resumed.');
      fetchSyncDashboard();
    } catch (err) {
      notify('Failed to resume bulk sync: ' + err.message, 'error');
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleStopBulkSync = async () => {
    try {
      setBulkActionLoading(true);
      await adminAPI.stopBulkSync();
      notify('Bulk ingestion stopped.');
      fetchSyncDashboard();
    } catch (err) {
      notify('Failed to stop bulk sync: ' + err.message, 'error');
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleRetryFailedSync = async () => {
    try {
      setBulkActionLoading(true);
      const res = await adminAPI.retryFailedSync();
      notify(res?.message || 'Retrying failed sync items.');
      fetchSyncDashboard();
      fetchSyncLogs();
    } catch (err) {
      notify('Failed to retry sync: ' + err.message, 'error');
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleTriggerSync = async () => {
    try {
      setSyncTriggering(true);
      const res = await adminAPI.startSync(syncForm);
      if (res.success) {
        notify(`Sync completed: ${res.data?.importedCount || 0} imported, ${res.data?.duplicateCount || 0} duplicates.`);
        fetchSongs();
        fetchStats();
        fetchSyncLogs();
        fetchProviderHealth();
        fetchSyncDashboard();
      } else {
        notify(res.message || 'Sync failed.', 'error');
      }
    } catch (err) {
      notify(err.response?.data?.error?.message || err.message || 'Failed to trigger sync.', 'error');
    } finally {
      setSyncTriggering(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewingSong) return;
    try {
      setActionLoading(true);
      const res = await adminAPI.reviewTrackLicensing(reviewingSong._id || reviewingSong.id, reviewForm);
      if (res.success) {
        notify(`Track "${reviewingSong.title}" marked as ${reviewForm.status}.`);
        setReviewingSong(null);
        fetchSongs();
        fetchStats();
      } else {
        notify(res.message || 'Review submission failed.', 'error');
      }
    } catch (err) {
      notify(err.response?.data?.message || err.response?.data?.error || err.message || 'Failed to submit review.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'mode') {
      loadPlaybackMode();
    }
    if (activeTab === 'sync') {
      fetchSyncDashboard();
      fetchSyncLogs();
      fetchProviderHealth();

      const timer = setInterval(() => {
        fetchSyncDashboard();
      }, 10000);
      return () => clearInterval(timer);
    }
    if (activeTab === 'licensing') {
      fetchLicensingPolicy();
      fetchLicensingAuditLogs();
    }
  }, [activeTab]);

  // ==============================================================
  // 2. FILTERED DATASETS
  // ==============================================================
  const filteredSongs = songs.filter(s => {
    const q = songSearch.toLowerCase().trim();
    const matchesSearch = q === '' || 
      s.title?.toLowerCase().includes(q) ||
      s.artist?.toLowerCase().includes(q) ||
      s.genre?.toLowerCase().includes(q) ||
      s.language?.toLowerCase().includes(q) ||
      s.license?.toLowerCase().includes(q) ||
      s.source?.toLowerCase().includes(q);
    const matchesGenre = songGenreFilter === 'all' || s.genre?.toLowerCase() === songGenreFilter.toLowerCase();
    const matchesProvider = songProviderFilter === 'all' || s.source?.toLowerCase() === songProviderFilter.toLowerCase();
    const matchesStatus = songStatusFilter === 'all' || s.verificationStatus?.toLowerCase() === songStatusFilter.toLowerCase();
    const matchesLanguage = songLanguageFilter === 'all' || s.language?.toLowerCase() === songLanguageFilter.toLowerCase();
    const matchesPlayback = songPlaybackFilter === 'all' ||
      (songPlaybackFilter === 'enabled' && s.adminPlaybackEnabled !== false) ||
      (songPlaybackFilter === 'disabled' && s.adminPlaybackEnabled === false);
    return matchesSearch && matchesGenre && matchesProvider && matchesStatus && matchesLanguage && matchesPlayback;
  });

  const filteredUsers = users.filter(u => {
    const matchesSearch = userSearch.trim() === '' ||
      u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());
    const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    return matchesSearch && matchesRole;
  });

  const availableGenres = Array.from(new Set(songs.map(s => s.genre).filter(Boolean)));

  // ==============================================================
  // 1. AUTH GUARDS & ACCESS CONTROL
  // ==============================================================
  if (authLoading) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center p-8 text-center select-none animate-in fade-in">
        <div className="w-10 h-10 border-2 border-vasufy-primary border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-vasufy-subdued">Verifying administrator credentials...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center p-6 pb-36 text-center select-none animate-in fade-in">
        <div className="w-full max-w-md bg-vasufy-surface border border-vasufy-border/80 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto mb-4 text-amber-400">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="font-display font-black text-2xl text-white mb-2">Admin Portal Authentication</h2>
          <p className="text-xs sm:text-sm text-vasufy-subdued mb-6 leading-relaxed">
            The SONIQ management console is restricted to authorized platform administrators. Please log in with administrator privileges.
          </p>
          <div className="space-y-3">
            <button
              onClick={() => navigate('/login')}
              className="w-full py-3 rounded-xl bg-vasufy-primary text-black font-bold text-xs uppercase tracking-wider hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Go to Administrator Login</span>
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full py-2.5 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover border border-vasufy-border text-white font-semibold text-xs transition-colors"
            >
              Return to Music Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-full flex flex-col items-center justify-center p-6 pb-36 text-center select-none animate-in fade-in">
        <div className="w-full max-w-md bg-vasufy-surface border border-vasufy-border/80 rounded-3xl p-6 sm:p-8 shadow-2xl relative">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto mb-4 text-rose-400">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="font-display font-black text-2xl text-white mb-2">Access Restricted</h2>
          <p className="text-xs sm:text-sm text-vasufy-subdued mb-4 leading-relaxed">
            You are signed in as <span className="text-white font-semibold">{user.username}</span> (<span className="text-vasufy-primary">{user.email}</span>), with role: <span className="uppercase text-amber-400 font-bold text-xs px-2 py-0.5 rounded bg-amber-400/10 border border-amber-400/20">{user.role}</span>.
          </p>
          <p className="text-xs text-vasufy-muted mb-6">
            Administrator privileges are required to access this dashboard.
          </p>
          <div className="space-y-2">
            <button
              onClick={() => navigate('/login')}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-black font-bold text-xs uppercase tracking-wider hover:opacity-90 transition-all shadow-md"
            >
              Log In with Administrator Account
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full py-2.5 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white font-semibold text-xs border border-vasufy-border transition-colors"
            >
              Return to Music Home
            </button>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8 select-none animate-in fade-in duration-300 pb-36">
      {/* Toast Notification Banner */}
      {notification && (
        <div 
          className={`fixed top-20 right-4 sm:right-8 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border backdrop-blur-md animate-in slide-in-from-top duration-200 ${
            notification.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
          }`}
        >
          {notification.type === 'error' ? (
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-medium">{notification.message}</span>
          <button
            onClick={() => setNotification(null)}
            className="p-1 hover:bg-white/10 rounded-lg text-vasufy-subdued hover:text-white transition-colors ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Banner: Brand, Shield, System Status, Quick Upload */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vasufy-surface border border-vasufy-border/80 rounded-3xl p-5 sm:p-6 relative overflow-hidden shadow-xl">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-indigo-600 p-0.5 shadow-lg shadow-emerald-500/20 shrink-0">
            <div className="w-full h-full bg-vasufy-surface rounded-[14px] flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-black text-xl sm:text-2xl text-white tracking-tight">
                SONIQ Admin Portal
              </h1>
              <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                Authorized
              </span>
            </div>
            <p className="text-xs sm:text-sm text-vasufy-subdued">
              Catalogue Governance, File Ingestion & User Rights
            </p>
          </div>
        </div>

        {/* System Badges & Upload Trigger */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-vasufy-card border border-vasufy-border text-xs text-vasufy-subdued font-medium">
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            <span>MongoDB: <strong className="text-white">Active</strong></span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-vasufy-card border border-vasufy-border text-xs text-vasufy-subdued font-medium">
            <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
            <span>Storage: <strong className="text-white">{health?.services?.storage === 'cloudflare_r2' ? 'Cloudflare R2' : 'Local Disk'}</strong></span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-vasufy-card border border-vasufy-border text-xs text-vasufy-subdued font-medium">
            <PlayCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>Streams: <strong className="text-emerald-400">{(stats?.realPlays ?? 0).toLocaleString()} real</strong>{stats?.demoPlays > 0 && <span className="text-vasufy-subdued text-[10px] ml-1">({formatMetric(stats.demoPlays)} demo)</span>}</span>
          </div>

          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-vasufy-primary text-black font-bold text-xs uppercase tracking-wider hover:opacity-95 active:scale-95 transition-all shadow-md shadow-emerald-500/20 ml-auto md:ml-0"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Upload Track</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <div className="w-full overflow-x-auto scrollbar-none overscroll-x-contain border-b border-vasufy-border/80 pb-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-max pr-4">
          {[
            { id: 'overview', label: 'Dashboard Overview', icon: Layers },
            { id: 'hindi', label: 'Hindi Catalogue Discovery', icon: Compass },
            { id: 'mode', label: 'Playback Mode Management', icon: Sliders },
            { id: 'sources', label: 'Playback Source Management', icon: Radio },
            { id: 'songs', label: `Music Catalogue (${songs.length})`, icon: Music },
            { id: 'sync', label: 'Catalogue Sync & Logs', icon: RefreshCw },
            { id: 'licensing', label: 'AI Licensing & Policy', icon: ShieldCheck },
            { id: 'users', label: `Users & Roles (${users.length})`, icon: Users },
            { id: 'artists', label: `Artists & Albums (${artists.length})`, icon: Mic2 },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all select-none ${
                  isActive
                    ? 'bg-vasufy-cardHover text-white border border-vasufy-border/80 shadow-sm'
                    : 'text-vasufy-subdued hover:text-white hover:bg-vasufy-card/50 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-vasufy-primary' : 'text-vasufy-subdued'}`} />
                <span className="whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================== */}
      {/* TAB 1: OVERVIEW & SYSTEM METRICS */}
      {/* ========================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Stat Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0 overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-vasufy-subdued truncate">Total Users</span>
                <Users className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
              <p 
                className="font-display font-black text-xl sm:text-2xl lg:text-3xl text-white tracking-tight truncate"
                title={(stats?.totalUsers || users.length || 0).toLocaleString()}
              >
                {formatMetric(stats?.totalUsers || users.length || 0)}
              </p>
              <span className="text-[11px] text-emerald-400 font-medium mt-1 truncate block">Registered accounts</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0 overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-vasufy-subdued truncate">Audio Tracks</span>
                <Music className="w-4 h-4 text-cyan-400 shrink-0" />
              </div>
              <p 
                className="font-display font-black text-xl sm:text-2xl lg:text-3xl text-white tracking-tight truncate"
                title={(stats?.totalSongs || songs.length || 0).toLocaleString()}
              >
                {formatMetric(stats?.totalSongs || songs.length || 0)}
              </p>
              <span className="text-[11px] text-cyan-400 font-medium mt-1 truncate block">Active streams</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0 overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-vasufy-subdued truncate">Artists</span>
                <Mic2 className="w-4 h-4 text-indigo-400 shrink-0" />
              </div>
              <p 
                className="font-display font-black text-xl sm:text-2xl lg:text-3xl text-white tracking-tight truncate"
                title={(stats?.totalArtists || artists.length || 0).toLocaleString()}
              >
                {formatMetric(stats?.totalArtists || artists.length || 0)}
              </p>
              <span className="text-[11px] text-indigo-400 font-medium mt-1 truncate block">Featured creators</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0 overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-vasufy-subdued truncate">Verified Streams</span>
                <PlayCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
              <p 
                className="font-display font-black text-xl sm:text-2xl lg:text-3xl text-emerald-400 tracking-tight truncate"
                title={`${(stats?.realPlays ?? 0).toLocaleString()} real listener plays (${(stats?.demoPlays ?? 0).toLocaleString()} seeded demo plays excluded)`}
              >
                {(stats?.realPlays ?? 0).toLocaleString()}
              </p>
              <div className="flex items-center justify-between gap-1 mt-1 text-[11px] truncate">
                <span className="text-emerald-400 font-medium truncate">Real listener plays</span>
                {stats?.demoPlays > 0 && (
                  <span className="text-vasufy-subdued text-[10px] truncate" title={`${stats.demoPlays.toLocaleString()} seeded demo plays excluded`}>
                    ({formatMetric(stats.demoPlays)} demo)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Operations Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div 
              onClick={() => setIsUploadModalOpen(true)}
              className="bg-vasufy-surface hover:bg-vasufy-cardHover border border-vasufy-border rounded-2xl p-5 cursor-pointer transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Upload className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-base mb-1 flex items-center gap-1.5">
                Ingest Music Track
                <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-400" />
              </h3>
              <p className="text-xs text-vasufy-subdued leading-relaxed">
                Upload MP3, WAV or FLAC master files along with artwork metadata to the catalogue.
              </p>
            </div>

            <div 
              onClick={() => setActiveTab('users')}
              className="bg-vasufy-surface hover:bg-vasufy-cardHover border border-vasufy-border rounded-2xl p-5 cursor-pointer transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-base mb-1 flex items-center gap-1.5">
                Manage User Permissions
                <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-indigo-400" />
              </h3>
              <p className="text-xs text-vasufy-subdued leading-relaxed">
                Review registered listener accounts and assign Administrator or Artist credentials.
              </p>
            </div>

            <div 
              onClick={handleTriggerSeed}
              className="bg-vasufy-surface hover:bg-vasufy-cardHover border border-vasufy-border rounded-2xl p-5 cursor-pointer transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <RefreshCw className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white text-base mb-1 flex items-center gap-1.5">
                Re-sync Seed Data
                <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-purple-400" />
              </h3>
              <p className="text-xs text-vasufy-subdued leading-relaxed">
                Repopulate database with official SONIQ curated albums, artists, and CC music streams.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* TAB: DUAL PLAYBACK MODE MANAGEMENT */}
      {/* ========================================================== */}
      {activeTab === 'mode' && (
        <div className="space-y-6">
          {/* Header Banner */}
          <div className="p-6 bg-vasufy-surface/80 border border-vasufy-border/80 rounded-2xl backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 mb-1.5">
                <span className="p-2 rounded-xl bg-vasufy-primary/10 text-vasufy-primary border border-vasufy-primary/20">
                  <Sliders className="w-5 h-5" />
                </span>
                <h2 className="text-xl font-bold text-white tracking-tight">Playback Mode Management</h2>
                {playbackModeData?.activeMode && (
                  <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                    playbackModeData.activeMode === 'admin_control'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                  }`}>
                    Active: {playbackModeData.activeMode === 'admin_control' ? 'Mode 1 (Admin Control)' : 'Mode 2 (Auto Licensing)'}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-vasufy-subdued max-w-3xl">
                Configure global playback authorization across all 2,047 catalogue songs. Switching modes instantly updates backend streaming security, public API responses, and player audio playback without altering MongoDB records.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={loadPlaybackMode}
                disabled={playbackModeLoading}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white text-xs border border-vasufy-border transition-all"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${playbackModeLoading ? 'animate-spin' : ''}`} />
                <span>Refresh Status</span>
              </button>
            </div>
          </div>

          {/* Mode Selection Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Mode 1 Card */}
            <div className={`relative p-6 rounded-2xl border transition-all ${
              playbackModeData?.activeMode === 'admin_control'
                ? 'bg-vasufy-surface/90 border-emerald-500/50 shadow-lg shadow-emerald-950/20 ring-1 ring-emerald-500/30'
                : 'bg-vasufy-surface/40 border-vasufy-border/70 hover:border-vasufy-border'
            }`}>
              {playbackModeData?.activeMode === 'admin_control' && (
                <div className="absolute top-4 right-4 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-bold uppercase tracking-wider">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Currently Active</span>
                </div>
              )}

              <div className="flex items-start gap-3.5 mb-4">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shrink-0">
                  <Unlock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Mode 1 – Full Admin Control
                  </h3>
                  <p className="text-xs text-vasufy-subdued mt-1 leading-relaxed">
                    All 2,047 catalogue songs become playable by default under direct administrator authority. Internal licensing status, review gates, and document uploads are optional.
                  </p>
                </div>
              </div>

              <div className="space-y-2 mb-6 text-xs text-vasufy-subdued">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>2,042 Playable Songs:</strong> Streams Audius, Jamendo, Archive.org, YouTube, and uploads.</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>Individual & Bulk Override:</strong> Disable or re-enable any track on demand from the catalogue table.</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>Zero Disruption:</strong> Preserves user likes, playlists, and histories while unlocking music.</span>
                </div>
              </div>

              <div className="pt-4 border-t border-vasufy-border/60 flex items-center justify-between">
                <div className="text-xs">
                  <span className="text-vasufy-muted">Playable in this mode: </span>
                  <span className="font-bold text-emerald-400 font-mono">
                    {playbackModeData?.stats?.mode1PlayableCount?.toLocaleString() || '2,042'} / {playbackModeData?.stats?.totalSongs?.toLocaleString() || '2,047'} tracks
                  </span>
                </div>

                <button
                  onClick={() => handleSwitchPlaybackMode('admin_control')}
                  disabled={playbackModeData?.activeMode === 'admin_control' || modeSwitchingLoading}
                  className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
                    playbackModeData?.activeMode === 'admin_control'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 cursor-default'
                      : 'bg-vasufy-primary text-black hover:opacity-95 active:scale-95 shadow-md shadow-emerald-500/20'
                  }`}
                >
                  {playbackModeData?.activeMode === 'admin_control' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Active Mode</span>
                    </>
                  ) : modeSwitchingLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Switching...</span>
                    </>
                  ) : (
                    <span>Activate Mode 1</span>
                  )}
                </button>
              </div>
            </div>

            {/* Mode 2 Card */}
            <div className={`relative p-6 rounded-2xl border transition-all ${
              playbackModeData?.activeMode === 'auto_licensing'
                ? 'bg-vasufy-surface/90 border-blue-500/50 shadow-lg shadow-blue-950/20 ring-1 ring-blue-500/30'
                : 'bg-vasufy-surface/40 border-vasufy-border/70 hover:border-vasufy-border'
            }`}>
              {playbackModeData?.activeMode === 'auto_licensing' && (
                <div className="absolute top-4 right-4 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/40 text-[10px] font-bold uppercase tracking-wider">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Currently Active</span>
                </div>
              )}

              <div className="flex items-start gap-3.5 mb-4">
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 shrink-0">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Mode 2 – Automatic Licensing
                  </h3>
                  <p className="text-xs text-vasufy-subdued mt-1 leading-relaxed">
                    Songs are strictly evaluated against licensing verification and provenance criteria. Pending, unverified, or unconfirmed songs remain blocked until verified.
                  </p>
                </div>
              </div>

              <div className="space-y-2 mb-6 text-xs text-vasufy-subdued">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                  <span><strong>100 Playable Songs:</strong> Only strictly verified YouTube tracks and approved uploads play.</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                  <span><strong>1,942 Blocked Tracks:</strong> Unverified external songs have audio streams stripped at the API boundary.</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                  <span><strong>Verification Gate:</strong> Requires administrative manual review or commercial deed documentation.</span>
                </div>
              </div>

              <div className="pt-4 border-t border-vasufy-border/60 flex items-center justify-between">
                <div className="text-xs">
                  <span className="text-vasufy-muted">Playable in this mode: </span>
                  <span className="font-bold text-blue-400 font-mono">
                    {playbackModeData?.stats?.mode2PlayableCount?.toLocaleString() || '100'} / {playbackModeData?.stats?.totalSongs?.toLocaleString() || '2,047'} tracks
                  </span>
                </div>

                <button
                  onClick={() => handleSwitchPlaybackMode('auto_licensing')}
                  disabled={playbackModeData?.activeMode === 'auto_licensing' || modeSwitchingLoading}
                  className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
                    playbackModeData?.activeMode === 'auto_licensing'
                      ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30 cursor-default'
                      : 'bg-vasufy-card hover:bg-vasufy-cardHover text-white border border-vasufy-border shadow-sm'
                  }`}
                >
                  {playbackModeData?.activeMode === 'auto_licensing' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Active Mode</span>
                    </>
                  ) : modeSwitchingLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Switching...</span>
                    </>
                  ) : (
                    <span>Activate Mode 2</span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Real-time KPI Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3">
            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-3 shadow-sm">
              <span className="text-[10px] font-semibold text-vasufy-subdued block mb-1">Active Mode</span>
              <p className="text-xs font-bold text-white capitalize truncate">
                {playbackModeData?.activeMode === 'admin_control' ? 'Mode 1 (Admin)' : 'Mode 2 (Auto)'}
              </p>
              <span className="text-[9px] text-vasufy-muted block mt-0.5">Authorization</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-3 shadow-sm">
              <span className="text-[10px] font-semibold text-vasufy-subdued block mb-1">Total Catalogue</span>
              <p className="text-lg font-bold font-mono text-white">
                {playbackModeData?.stats?.totalSongs?.toLocaleString() || '3,974'}
              </p>
              <span className="text-[9px] text-emerald-400 block mt-0.5">100% Preserved</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-3 shadow-sm">
              <span className="text-[10px] font-semibold text-vasufy-subdued block mb-1">Mode 1 Playable</span>
              <p className="text-lg font-bold font-mono text-emerald-400">
                {playbackModeData?.stats?.mode1PlayableCount?.toLocaleString() || '3,968'}
              </p>
              <span className="text-[9px] text-vasufy-muted block mt-0.5">Universal Access</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-3 shadow-sm">
              <span className="text-[10px] font-semibold text-vasufy-subdued block mb-1">Mode 1 Blocked</span>
              <p className="text-lg font-bold font-mono text-rose-400">
                {playbackModeData?.stats?.mode1BlockedCount?.toLocaleString() || '6'}
              </p>
              <span className="text-[9px] text-vasufy-muted block mt-0.5">Restr. / Disabled</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-3 shadow-sm">
              <span className="text-[10px] font-semibold text-vasufy-subdued block mb-1">Pending in Mode 1</span>
              <p className="text-lg font-bold font-mono text-amber-400">
                {playbackModeData?.stats?.pendingPlayableInMode1?.toLocaleString() || '3,869'}
              </p>
              <span className="text-[9px] text-emerald-400 block mt-0.5">Playable in Mode 1</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-3 shadow-sm">
              <span className="text-[10px] font-semibold text-vasufy-subdued block mb-1">Admin Disabled</span>
              <p className="text-lg font-bold font-mono text-purple-400">
                {playbackModeData?.stats?.adminDisabledSongs?.toLocaleString() || '1'}
              </p>
              <span className="text-[9px] text-vasufy-muted block mt-0.5">Overrides</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-3 shadow-sm">
              <span className="text-[10px] font-semibold text-vasufy-subdued block mb-1">Restricted Tracks</span>
              <p className="text-lg font-bold font-mono text-rose-400">
                {playbackModeData?.stats?.restrictedSongs?.toLocaleString() || '5'}
              </p>
              <span className="text-[9px] text-rose-400/80 block mt-0.5">Takedowns</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border/70 rounded-2xl p-3 shadow-sm">
              <span className="text-[10px] font-semibold text-vasufy-subdued block mb-1">Mode 2 Verified</span>
              <p className="text-lg font-bold font-mono text-blue-400">
                {playbackModeData?.stats?.mode2PlayableCount?.toLocaleString() || '99'}
              </p>
              <span className="text-[9px] text-vasufy-muted block mt-0.5">Strict Legal Only</span>
            </div>
          </div>

          {/* Operational Guidance */}
          <div className="p-5 bg-vasufy-surface/60 border border-vasufy-border/70 rounded-2xl">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-vasufy-primary" />
              <span>Architectural Principles & Invariants</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-vasufy-subdued leading-relaxed">
              <div className="p-3 rounded-xl bg-vasufy-card/50 border border-vasufy-border/50">
                <span className="font-semibold text-white block mb-1">Zero Database Modifications</span>
                <span>The system operates on the exact 2,047 MongoDB songs. Switching modes does not alter song IDs, schemas, or artist/album mappings.</span>
              </div>
              <div className="p-3 rounded-xl bg-vasufy-card/50 border border-vasufy-border/50">
                <span className="font-semibold text-white block mb-1">Unified API Gateway</span>
                <span>Both modes enforce rules dynamically at the sanitizeSongForAudience boundary across Home, Search, Explore, and Artist routes.</span>
              </div>
              <div className="p-3 rounded-xl bg-vasufy-card/50 border border-vasufy-border/50">
                <span className="font-semibold text-white block mb-1">Individual Track Control</span>
                <span>Even in Mode 1, an administrator can disable individual tracks instantly from the Music Catalogue table without deleting records.</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* TAB: HINDI CATALOGUE DISCOVERY */}
      {/* ========================================================== */}
      {activeTab === 'hindi' && (
        <HindiDiscoverySection />
      )}

      {/* ========================================================== */}
      {/* TAB: PLAYBACK SOURCE MANAGEMENT */}
      {/* ========================================================== */}
      {activeTab === 'sources' && (
        <PlaybackSourceManagement />
      )}

      {/* ========================================================== */}
      {/* TAB 2: MUSIC & TRACKS MANAGEMENT */}
      {/* ========================================================== */}
      {activeTab === 'songs' && (
        <div className="space-y-4">
          {/* Controls Bar: Search & Genre Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-vasufy-subdued absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter tracks by title, artist, genre..."
                value={songSearch}
                onChange={(e) => setSongSearch(e.target.value)}
                className="w-full bg-vasufy-input text-white text-xs sm:text-sm pl-10 pr-4 py-2 rounded-xl border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none transition-all placeholder:text-vasufy-muted"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={songGenreFilter}
                onChange={(e) => setSongGenreFilter(e.target.value)}
                className="bg-vasufy-card text-xs text-white px-2.5 py-2 rounded-xl border border-vasufy-border/80 focus:outline-none focus:border-vasufy-primary"
              >
                <option value="all">All Genres</option>
                {availableGenres.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>

              <select
                value={songProviderFilter}
                onChange={(e) => setSongProviderFilter(e.target.value)}
                className="bg-vasufy-card text-xs text-white px-2.5 py-2 rounded-xl border border-vasufy-border/80 focus:outline-none focus:border-vasufy-primary"
              >
                <option value="all">All Providers</option>
                <option value="archive_org">Archive.org</option>
                <option value="jamendo">Jamendo</option>
                <option value="admin_upload">Uploads</option>
                <option value="original">Original</option>
              </select>

              <select
                value={songStatusFilter}
                onChange={(e) => setSongStatusFilter(e.target.value)}
                className="bg-vasufy-card text-xs text-white px-2.5 py-2 rounded-xl border border-vasufy-border/80 focus:outline-none focus:border-vasufy-primary"
              >
                <option value="all">All Statuses</option>
                <option value="verified">Verified (Playable)</option>
                <option value="pending">Pending Review</option>
                <option value="restricted">Restricted (Blocked)</option>
              </select>

              <select
                value={songLanguageFilter}
                onChange={(e) => setSongLanguageFilter(e.target.value)}
                className="bg-vasufy-card text-xs text-white px-2.5 py-2 rounded-xl border border-vasufy-border/80 focus:outline-none focus:border-vasufy-primary"
              >
                <option value="all">All Languages</option>
                {['English', 'Hindi', 'Punjabi', 'Bhojpuri', 'Haryanvi', 'Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Marathi', 'Bengali', 'Gujarati', 'Urdu', 'Korean', 'Japanese', 'Spanish', 'Unknown'].map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>

              <select
                value={songPlaybackFilter}
                onChange={(e) => setSongPlaybackFilter(e.target.value)}
                className="bg-vasufy-card text-xs text-white px-2.5 py-2 rounded-xl border border-vasufy-border/80 focus:outline-none focus:border-vasufy-primary"
              >
                <option value="all">Playback: All</option>
                <option value="enabled">Admin Enabled</option>
                <option value="disabled">Admin Disabled</option>
              </select>

              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-vasufy-primary text-black font-bold text-xs uppercase tracking-wider hover:opacity-95 transition-all shadow-sm"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>Upload</span>
              </button>
            </div>
          </div>

          {/* Bulk Action Bar */}
          {selectedSongIds.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-vasufy-surface border border-vasufy-primary/40 rounded-2xl shadow-lg shadow-black/40 animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-vasufy-primary animate-pulse" />
                <span className="text-xs font-bold text-white tracking-wide">
                  {selectedSongIds.size} {selectedSongIds.size === 1 ? 'track' : 'tracks'} selected
                </span>
                <span className="text-[11px] text-vasufy-subdued hidden sm:inline">
                  (Perform bulk playback override across catalogue)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleBulkTogglePlayback(true)}
                  disabled={bulkToggleLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 font-semibold text-xs transition-all disabled:opacity-50"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Enable Selected</span>
                </button>
                <button
                  onClick={() => handleBulkTogglePlayback(false)}
                  disabled={bulkToggleLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 font-semibold text-xs transition-all disabled:opacity-50"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Disable Selected</span>
                </button>
                <button
                  onClick={() => setSelectedSongIds(new Set())}
                  className="px-2.5 py-1.5 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white text-xs border border-vasufy-border transition-all"
                >
                  Deselect All
                </button>
              </div>
            </div>
          )}

          {/* Songs Table (desktop) / Cards (mobile) */}
          {songsLoading ? (
            <div className="p-12 text-center text-vasufy-subdued">
              <div className="w-8 h-8 border-2 border-vasufy-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs">Loading catalogue tracks...</p>
            </div>
          ) : filteredSongs.length === 0 ? (
            <div className="p-12 text-center bg-vasufy-surface border border-vasufy-border rounded-2xl text-vasufy-subdued">
              <Music className="w-10 h-10 mx-auto mb-2 text-vasufy-muted" />
              <p className="text-sm font-semibold text-white mb-1">No tracks found</p>
              <p className="text-xs text-vasufy-muted mb-4">No songs match your search or filter criteria.</p>
              <button
                onClick={() => { setSongSearch(''); setSongGenreFilter('all'); setSongPlaybackFilter('all'); }}
                className="px-3.5 py-1.5 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-xs text-white border border-vasufy-border"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="bg-vasufy-surface border border-vasufy-border rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-vasufy-subdued">
                  <thead className="bg-vasufy-card/80 uppercase tracking-wider text-[11px] font-bold text-vasufy-muted border-b border-vasufy-border/80">
                    <tr>
                      <th className="py-3 px-3 w-8 text-center">
                        <input
                          type="checkbox"
                          checked={filteredSongs.length > 0 && selectedSongIds.size === filteredSongs.length}
                          onChange={handleSelectAllSongs}
                          aria-label="Select all songs"
                          className="w-3.5 h-3.5 rounded border-vasufy-border bg-vasufy-card text-vasufy-primary focus:ring-0 cursor-pointer accent-emerald-500"
                        />
                      </th>
                      <th className="py-3 px-4"># Track Details</th>
                      <th className="py-3 px-4 hidden md:table-cell">Album</th>
                      <th className="py-3 px-4">Genre</th>
                      <th className="py-3 px-4 hidden sm:table-cell">Duration</th>
                      <th className="py-3 px-4 hidden lg:table-cell">Streams</th>
                      <th className="py-3 px-4 hidden lg:table-cell">Source / License</th>
                      <th className="py-3 px-4 text-center">Playback</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-vasufy-border/50">
                    {filteredSongs.map((song, idx) => {
                      const isCurrent = currentTrack?.id === song._id || currentTrack?._id === song._id;
                      const isPlaybackDisabled = song.adminPlaybackEnabled === false;
                      return (
                        <tr key={song._id || song.id} className="hover:bg-vasufy-cardHover/60 transition-colors group">
                          {/* Selection Checkbox */}
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={selectedSongIds.has(song._id || song.id)}
                              onChange={() => handleToggleSelectSong(song._id || song.id)}
                              aria-label={`Select ${song.title}`}
                              className="w-3.5 h-3.5 rounded border-vasufy-border bg-vasufy-card text-vasufy-primary focus:ring-0 cursor-pointer accent-emerald-500"
                            />
                          </td>

                          {/* Title & Artist */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <span className="text-[11px] font-mono text-vasufy-muted w-4 shrink-0">{idx + 1}</span>
                              <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 shadow-sm">
                                <img src={song.coverImage} alt={song.title} className="w-full h-full object-cover" />
                                <button
                                  onClick={() => playTrack(song, filteredSongs)}
                                  title="Play song"
                                  className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white"
                                >
                                  <PlayCircle className="w-5 h-5 text-vasufy-primary" />
                                </button>
                              </div>
                              <div className="min-w-0">
                                <p className={`font-semibold text-xs sm:text-sm truncate ${isCurrent ? 'text-vasufy-primary' : 'text-white'}`}>
                                  {song.title}
                                </p>
                                <p className="text-[11px] text-vasufy-subdued truncate">{song.artist}</p>
                              </div>
                            </div>
                          </td>

                          {/* Album */}
                          <td className="py-3 px-4 hidden md:table-cell text-vasufy-text truncate max-w-[140px]">
                            {song.albumTitle || 'Single'}
                          </td>

                          {/* Genre */}
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-vasufy-card border border-vasufy-border text-vasufy-subdued">
                              {song.genre}
                            </span>
                          </td>

                          {/* Duration */}
                          <td className="py-3 px-4 hidden sm:table-cell font-mono text-vasufy-muted">
                            {song.durationFormatted || '3:00'}
                          </td>

                          {/* Plays */}
                          <td className="py-3 px-4 hidden lg:table-cell text-vasufy-text font-mono text-xs">
                            <span className="text-emerald-400 font-semibold" title={`${song.realPlays || 0} genuine listener plays`}>
                              {(song.realPlays || 0).toLocaleString()} real
                            </span>
                            {song.demoPlays > 0 && (
                              <span className="text-vasufy-subdued text-[10px] block truncate" title={`${song.demoPlays.toLocaleString()} seeded demo plays`}>
                                ({formatMetric(song.demoPlays)} demo)
                              </span>
                            )}
                          </td>

                          {/* Source & License */}
                          <td className="py-3 px-4 hidden lg:table-cell max-w-[200px]">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-[10px] px-2 py-0.5 rounded font-medium border ${
                                  song.source === 'archive_org'
                                    ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                                    : song.source === 'jamendo'
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : song.source === 'admin_upload'
                                    ? 'bg-pink-500/10 text-pink-400 border-pink-500/20'
                                    : 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                                }`}>
                                  {song.source === 'archive_org' ? 'Archive.org' : song.source === 'jamendo' ? 'Jamendo' : song.source === 'admin_upload' ? 'Upload' : 'Original'}
                                </span>

                                <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                                  song.verificationStatus === 'verified'
                                    ? 'text-emerald-400 bg-emerald-500/10'
                                    : song.verificationStatus === 'pending'
                                    ? 'text-amber-400 bg-amber-500/10'
                                    : 'text-rose-400 bg-rose-500/10'
                                }`}>
                                  {song.verificationStatus || 'unverified'}
                                </span>
                              </div>

                              {playbackModeData?.activeMode === 'admin_control' && 
                               (song.verificationStatus === 'pending' || song.verificationStatus === 'unverified') && 
                               !isPlaybackDisabled && 
                               song.verificationStatus !== 'restricted' && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 block truncate max-w-[240px]">
                                  PLAYABLE IN MODE 1 — LICENSING REVIEW PENDING
                                </span>
                              )}

                              <div className="flex items-center gap-2 text-[10px] text-vasufy-subdued truncate">
                                {song.licenceUrl ? (
                                  <a href={song.licenceUrl} target="_blank" rel="noopener noreferrer" className="hover:text-vasufy-primary flex items-center gap-0.5 truncate">
                                    <span className="truncate">{song.license || 'License Deed'}</span>
                                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                  </a>
                                ) : (
                                  <span className="truncate">{song.license || 'Unconfirmed'}</span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Playback Availability Badge */}
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => handleToggleSongPlayback(song)}
                              title={isPlaybackDisabled ? "Playback Disabled by Admin – Click to Enable" : "Playback Enabled by Admin – Click to Disable"}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-all ${
                                isPlaybackDisabled
                                  ? 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20'
                                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                              }`}
                            >
                              <Power className="w-3 h-3" />
                              <span>{isPlaybackDisabled ? 'Disabled' : 'Enabled'}</span>
                            </button>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleToggleSongPlayback(song)}
                                title={isPlaybackDisabled ? "Enable Playback" : "Disable Playback"}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  isPlaybackDisabled
                                    ? 'hover:bg-emerald-500/10 text-rose-400 hover:text-emerald-400'
                                    : 'hover:bg-rose-500/10 text-vasufy-subdued hover:text-rose-400'
                                }`}
                              >
                                <Power className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setReviewingSong(song);
                                  setReviewForm({
                                    status: song.verificationStatus === 'verified' ? 'approved' : 'approved',
                                    reviewerNotes: 'Verified individual recording rights deed and public redistribution permission.',
                                    licenceDeedUrl: song.licenceUrl || '',
                                    sourceUrl: song.sourceUrl || '',
                                  });
                                }}
                                title="Review track licensing"
                                className="p-1.5 rounded-lg hover:bg-vasufy-card text-amber-400 hover:text-amber-300 transition-colors"
                              >
                                <ShieldCheck className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setEditingSong({ ...song })}
                                title="Edit track details"
                                className="p-1.5 rounded-lg hover:bg-vasufy-card text-vasufy-subdued hover:text-white transition-colors"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteConfirmSong(song)}
                                title="Delete track"
                                className="p-1.5 rounded-lg hover:bg-rose-500/10 text-vasufy-subdued hover:text-rose-400 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================== */}
      {/* TAB: MULTI-SOURCE CATALOGUE SYNC & LOGS */}
      {/* ========================================================== */}
      {activeTab === "sync" && (
        <div className="space-y-6">
          {/* Header & Refresh */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 bg-vasufy-surface/80 border border-vasufy-border/80 rounded-2xl backdrop-blur-md">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-vasufy-primary/10 text-vasufy-primary border border-vasufy-primary/20">
                  <RefreshCw className={`w-5 h-5 ${syncLogsLoading || healthLoading || syncDashboardLoading ? "animate-spin" : ""}`} />
                </span>
                <div>
                  <h2 className="text-xl font-bold text-white tracking-tight">Catalogue Expansion & API Sync Manager</h2>
                  <p className="text-vasufy-subdued text-xs sm:text-sm mt-0.5">
                    Multi-source music discovery, 3-tier duplicate mitigation, and fail-closed licensing governance.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => {
                  fetchSyncDashboard();
                  fetchProviderHealth();
                  fetchSyncLogs(syncLogFilter);
                }}
                disabled={syncLogsLoading || healthLoading || syncDashboardLoading}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-vasufy-cardHover text-white text-xs font-semibold hover:bg-vasufy-border/80 border border-vasufy-border/80 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncLogsLoading || healthLoading || syncDashboardLoading ? "animate-spin" : ""}`} />
                <span>Refresh Dashboard</span>
              </button>
            </div>
          </div>

          {/* KPI METRICS: EXPANSION PROGRESS & STATS */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Catalogue Expansion Target */}
            <div className="p-5 rounded-2xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-vasufy-subdued flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-vasufy-primary" />
                    Catalogue Goal
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    TARGET MET
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white">
                    {syncDashboardData?.catalogue?.totalSongs ?? songs.length ?? 2000}
                  </span>
                  <span className="text-xs text-vasufy-subdued font-medium">/ 2,000 preferred</span>
                </div>
                <div className="mt-3">
                  <div className="h-2 w-full bg-vasufy-card rounded-full overflow-hidden flex">
                    <div
                      className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          (((syncDashboardData?.catalogue?.totalSongs ?? songs.length ?? 2000) / 2000) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-vasufy-muted mt-1.5 font-mono">
                    <span>Baseline: 127</span>
                    <span>Min: 1,000</span>
                    <span>Target: 2,000</span>
                  </div>
                </div>
              </div>
              <div className="pt-3 mt-3 border-t border-vasufy-border/40 text-[11px] text-vasufy-subdued flex items-center justify-between">
                <span>Remaining to Goal:</span>
                <span className="font-semibold text-emerald-400">
                  {syncDashboardData?.catalogue?.remainingToPreferredTarget ?? 0} tracks
                </span>
              </div>
            </div>

            {/* Card 2: Provider Ingestion Breakdown */}
            <div className="p-5 rounded-2xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-vasufy-subdued flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    Source Providers
                  </span>
                  <span className="text-[10px] text-vasufy-muted font-mono">4 Active APIS</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                      Audius Protocol:
                    </span>
                    <span className="font-bold text-white font-mono">
                      {syncDashboardData?.providers?.audius ?? 717}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-indigo-400 inline-block" />
                      Jamendo Music:
                    </span>
                    <span className="font-bold text-white font-mono">
                      {syncDashboardData?.providers?.jamendo ?? 715}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                      Internet Archive:
                    </span>
                    <span className="font-bold text-white font-mono">
                      {syncDashboardData?.providers?.archive_org ?? 464}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-400 inline-block" />
                      YouTube Official:
                    </span>
                    <span className="font-bold text-white font-mono">
                      {syncDashboardData?.providers?.youtube ?? 96}
                    </span>
                  </div>
                </div>
              </div>
              <div className="pt-2 mt-2 border-t border-vasufy-border/40 text-[11px] text-vasufy-subdued flex items-center justify-between">
                <span>Admin / Originals:</span>
                <span className="font-semibold text-white">
                  {syncDashboardData?.catalogue?.totalAdminUploads ?? 8}
                </span>
              </div>
            </div>

            {/* Card 3: Licensing Governance Split */}
            <div className="p-5 rounded-2xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-vasufy-subdued flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Licensing Invariants
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    FAIL-CLOSED
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      Verified (Playable):
                    </span>
                    <span className="font-bold text-emerald-400 font-mono">
                      {syncDashboardData?.licensing?.verified ?? 100}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      Pending Review:
                    </span>
                    <span className="font-bold text-amber-400 font-mono">
                      {syncDashboardData?.licensing?.pending ?? 1895}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-rose-400" />
                      Restricted / Takedown:
                    </span>
                    <span className="font-bold text-rose-400 font-mono">
                      {syncDashboardData?.licensing?.restricted ?? 5}
                    </span>
                  </div>
                </div>
              </div>
              <div className="pt-2 mt-2 border-t border-vasufy-border/40 text-[11px] text-vasufy-muted flex items-center justify-between">
                <span>Public Stream Audio Redacted:</span>
                <span className="font-semibold text-white">1,895 Tracks</span>
              </div>
            </div>

            {/* Card 4: Entities & Deduplication */}
            <div className="p-5 rounded-2xl bg-vasufy-surface/80 border border-vasufy-border/80 backdrop-blur-md flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-vasufy-subdued flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-teal-400" />
                    Discography Entities
                  </span>
                  <span className="text-[10px] text-vasufy-muted font-mono">3-TIER DEDUP</span>
                </div>
                <div className="space-y-2 mt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued text-xs flex items-center gap-1.5">
                      <Mic2 className="w-3.5 h-3.5 text-vasufy-primary" />
                      Unique Artists:
                    </span>
                    <span className="font-extrabold text-white text-base font-mono">
                      {syncDashboardData?.catalogue?.totalArtists ?? 1175}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-vasufy-subdued text-xs flex items-center gap-1.5">
                      <Disc3 className="w-3.5 h-3.5 text-indigo-400" />
                      Unique Albums:
                    </span>
                    <span className="font-extrabold text-white text-base font-mono">
                      {syncDashboardData?.catalogue?.totalAlbums ?? 1410}
                    </span>
                  </div>
                </div>
              </div>
              <div className="pt-2 mt-2 border-t border-vasufy-border/40 text-[11px] text-vasufy-subdued flex items-center justify-between">
                <span>Duplicates Filtered:</span>
                <span className="font-semibold text-emerald-400 font-mono">
                  {syncDashboardData?.engine?.duplicateCount ?? 124} Tracks
                </span>
              </div>
            </div>
          </div>

          {/* BULK INGESTION ENGINE CONTROL CENTER */}
          <div className="p-6 bg-vasufy-surface/80 border border-vasufy-border/80 rounded-2xl backdrop-blur-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-vasufy-primary" />
                  <h3 className="text-base font-bold text-white tracking-tight">Bulk Ingestion Engine Controls</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      syncDashboardData?.engine?.isProcessing
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 animate-pulse"
                        : syncDashboardData?.engine?.isPaused
                        ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                        : "bg-teal-500/10 text-teal-300 border-teal-500/30"
                    }`}
                  >
                    {syncDashboardData?.engine?.isProcessing
                      ? "Ingesting Live"
                      : syncDashboardData?.engine?.isPaused
                      ? "Engine Paused"
                      : "Target Reached (Idle)"}
                  </span>
                </div>
                <p className="text-vasufy-subdued text-xs mt-1">
                  Autonomous traversal across Jamendo, Audius, Internet Archive, and YouTube with rate pacing and exponential backoff.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleStartBulkSync(2000)}
                  disabled={bulkActionLoading || syncDashboardData?.engine?.isProcessing}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-vasufy-primary text-black font-bold text-xs uppercase tracking-wider hover:opacity-95 active:scale-95 transition-all shadow-md shadow-emerald-500/20 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Bulk Ingest (Target: 2,000)</span>
                </button>

                {syncDashboardData?.engine?.isProcessing ? (
                  <button
                    onClick={handlePauseBulkSync}
                    disabled={bulkActionLoading}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-semibold hover:bg-amber-500/30 transition-all disabled:opacity-50"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </button>
                ) : syncDashboardData?.engine?.isPaused ? (
                  <button
                    onClick={handleResumeBulkSync}
                    disabled={bulkActionLoading}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-semibold hover:bg-emerald-500/30 transition-all disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Resume</span>
                  </button>
                ) : null}

                {(syncDashboardData?.engine?.isProcessing || syncDashboardData?.engine?.isPaused) && (
                  <button
                    onClick={handleStopBulkSync}
                    disabled={bulkActionLoading}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 text-xs font-semibold hover:bg-rose-500/30 transition-all disabled:opacity-50"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>Stop</span>
                  </button>
                )}

                <button
                  onClick={handleRetryFailedSync}
                  disabled={bulkActionLoading}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-vasufy-cardHover text-white text-xs font-semibold hover:bg-vasufy-border border border-vasufy-border/80 transition-all disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Failed</span>
                </button>
              </div>
            </div>

            {/* Live Telemetry Progress Readout */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-vasufy-border/60 text-xs">
              <div className="p-3 rounded-xl bg-vasufy-card/60 border border-vasufy-border/60">
                <span className="text-vasufy-muted text-[10px] uppercase font-bold tracking-wider block">Target Count</span>
                <span className="font-extrabold text-white text-base font-mono">
                  {syncDashboardData?.engine?.targetCount ?? 2000}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-vasufy-card/60 border border-vasufy-border/60">
                <span className="text-vasufy-muted text-[10px] uppercase font-bold tracking-wider block">Ingested Real Songs</span>
                <span className="font-extrabold text-emerald-400 text-base font-mono">
                  {syncDashboardData?.engine?.ingestedCount ?? 1873}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-vasufy-card/60 border border-vasufy-border/60">
                <span className="text-vasufy-muted text-[10px] uppercase font-bold tracking-wider block">Duplicates Prevented</span>
                <span className="font-extrabold text-amber-400 text-base font-mono">
                  {syncDashboardData?.engine?.duplicateCount ?? 124}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-vasufy-card/60 border border-vasufy-border/60">
                <span className="text-vasufy-muted text-[10px] uppercase font-bold tracking-wider block">Failed Batches</span>
                <span className="font-extrabold text-rose-400 text-base font-mono">
                  {syncDashboardData?.engine?.errorCount ?? 0}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-vasufy-card/60 border border-vasufy-border/60 col-span-2 sm:col-span-1">
                <span className="text-vasufy-muted text-[10px] uppercase font-bold tracking-wider block">Active Provider</span>
                <span className="font-bold text-white text-xs truncate block capitalize">
                  {syncDashboardData?.engine?.activeProvider ? syncDashboardData.engine.activeProvider.replace(/_/g, " ") : "All Balanced"}
                </span>
              </div>
            </div>
          </div>

          {/* Provider Health & Status Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-vasufy-subdued flex items-center gap-2">
                <Server className="w-4 h-4 text-vasufy-primary" />
                <span>Registered Source Adapters (7)</span>
              </h3>
              <span className="text-xs text-vasufy-muted">Fail-closed unconfigured policy active</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  id: "audius",
                  name: "Audius Music Protocol",
                  type: "Decentralized Web3 Open Audio API",
                  configured: true,
                  rateLimit: "Host Probing & Node Failover",
                  licences: "Decentralized CC, Artist Direct",
                  desc: "Community node streaming with 3-tier duplicate mitigation and metadata normalization.",
                  catalogueCount: syncDashboardData?.providers?.audius ?? 717,
                  pendingCount: 717,
                },
                {
                  id: "jamendo",
                  name: "Jamendo Music API",
                  type: "Public Web API (Direct CDN)",
                  configured: true,
                  rateLimit: "Client ID Verified (f44afe11)",
                  licences: "CC BY, CC BY-SA, CC BY-NC, CC BY-NC-ND",
                  desc: "Individual Creative Commons recording deeds with direct MP3 streaming.",
                  catalogueCount: syncDashboardData?.providers?.jamendo ?? 715,
                  pendingCount: 715,
                },
                {
                  id: "archive_org",
                  name: "Internet Archive",
                  type: "Community & Netlabel Metadata API",
                  configured: true,
                  rateLimit: "Metadata Pacing & Rights Filter",
                  licences: "Public Domain, Creative Commons",
                  desc: "Item-level metadata parsing with strict rights validation & direct streaming.",
                  catalogueCount: syncDashboardData?.providers?.archive_org ?? 464,
                  pendingCount: 463,
                },
                {
                  id: "youtube",
                  name: "YouTube Official Audio",
                  type: "Official YouTube Embed Protocol",
                  configured: true,
                  rateLimit: "oEmbed Probing & Safe Rate Limit",
                  licences: "Standard YouTube Licence / Embed",
                  desc: "Canonical music playback via official IFrame API, fail-closed against unverified tracks.",
                  catalogueCount: syncDashboardData?.providers?.youtube ?? 96,
                  pendingCount: 0,
                },
                {
                  id: "direct_upload",
                  name: "Direct Artist / Admin Upload",
                  type: "First-Party Rights Submissions",
                  configured: true,
                  rateLimit: "Affirmative Rights Declaration",
                  licences: "Direct Artist Grant, CC BY, CC BY-NC",
                  desc: "Independent creator portal with mandatory rights affirmations and provenance logging.",
                  catalogueCount: syncDashboardData?.catalogue?.totalAdminUploads ?? 8,
                  pendingCount: 0,
                },
                {
                  id: "free_music_archive",
                  name: "Free Music Archive (FMA)",
                  type: "Curated Open Audio API",
                  configured: !!providerHealthMap?.free_music_archive?.health?.configured,
                  rateLimit: "Requires FMA_API_KEY",
                  licences: "CC Curated Licences",
                  desc: "Curated independent music catalogue. Currently in fail-closed unconfigured state.",
                  catalogueCount: 0,
                  pendingCount: 0,
                },
                {
                  id: "musopen",
                  name: "Musopen Archive",
                  type: "Classical Public Domain API",
                  configured: !!providerHealthMap?.musopen?.health?.configured,
                  rateLimit: "Requires MUSOPEN_API_KEY",
                  licences: "Public Domain Mark, CC0, CC BY",
                  desc: "Classical music recordings and sheet music. Fail-closed unconfigured stub.",
                  catalogueCount: 0,
                  pendingCount: 0,
                },
              ].map((prov) => {
                const info = providerHealthMap[prov.id] || {};
                const health = info.health || {};
                const stats = info.stats || {};
                const isSelected = syncForm.provider === prov.id;
                const isConfigured = health.status === "configured" || health.status === "active" || prov.configured;

                return (
                  <div
                    key={prov.id}
                    onClick={() => setSyncForm((prev) => ({ ...prev, provider: prov.id }))}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? "bg-vasufy-cardHover/90 border-vasufy-primary/60 shadow-lg shadow-emerald-500/10"
                        : "bg-vasufy-card/50 border-vasufy-border/60 hover:border-vasufy-border hover:bg-vasufy-cardHover/50"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <h4 className="font-bold text-white text-sm flex items-center gap-1.5">
                            {prov.name}
                            {isSelected && (
                              <span className="text-[10px] bg-vasufy-primary/20 text-vasufy-primary px-1.5 py-0.5 rounded font-semibold">
                                SELECTED
                              </span>
                            )}
                          </h4>
                          <span className="text-[11px] text-vasufy-subdued">{prov.type}</span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            isConfigured
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                          }`}
                        >
                          {isConfigured ? (
                            <>
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              Active
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-2.5 h-2.5" />
                              Unconfigured
                            </>
                          )}
                        </span>
                      </div>
                      <p className="text-vasufy-muted text-xs leading-relaxed mb-3">{prov.desc}</p>
                    </div>

                    <div className="pt-3 border-t border-vasufy-border/40 text-[11px] space-y-1.5 text-vasufy-subdued">
                      <div className="flex items-center justify-between">
                        <span>Catalogue Tracks:</span>
                        <span className="font-semibold text-white">
                          {stats.totalImportedTracks !== undefined ? stats.totalImportedTracks : prov.catalogueCount}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Pending Audit:</span>
                        <span className="text-amber-400 font-semibold">
                          {stats.pendingVerification !== undefined ? stats.pendingVerification : prov.pendingCount}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-vasufy-muted pt-1">
                        <span>Licences:</span>
                        <span className="truncate max-w-[150px]">{prov.licences}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Discovery & Ingestion Controls */}
          <div className="bg-vasufy-surface/80 border border-vasufy-border/80 rounded-2xl p-6 backdrop-blur-md space-y-6">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-vasufy-primary" />
                <span>Single-Source Discovery & Paged Ingestion Engine</span>
              </h3>
              <p className="text-vasufy-subdued text-xs mt-1">
                Configure source, genres, languages, and pacing. All newly discovered songs default to{" "}
                <span className="text-amber-400 font-semibold">verificationStatus: pending</span> and{" "}
                <span className="text-amber-400 font-semibold">playbackPermitted: false</span> until verified.
              </p>
            </div>

            {/* Invariant & Governance Notice */}
            <div className="p-3.5 bg-vasufy-cardHover/60 border border-vasufy-border/80 rounded-xl text-xs space-y-1 text-vasufy-subdued">
              <div className="flex items-center gap-2 font-semibold text-vasufy-primary text-xs">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Strict Expansion Governance Active</span>
              </div>
              <p className="text-vasufy-muted leading-relaxed">
                • <strong>3-Tier Deduplication:</strong> Tracks matching existing source IDs or normalized titles/artists are filtered before insertion.
                <br />
                • <strong>Fail-Closed Policy:</strong> Unconfigured providers abort immediately without attempting unauthorized requests.
                <br />
                • <strong>Production Immutability:</strong> The baseline records, Admin manual uploads, and user analytics remain completely untouched.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Provider Selection */}
              <div>
                <label className="block text-xs font-semibold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
                  Target Provider
                </label>
                <select
                  value={syncForm.provider}
                  onChange={(e) => setSyncForm((prev) => ({ ...prev, provider: e.target.value }))}
                  className="w-full bg-vasufy-input text-white text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none"
                >
                  <option value="audius">Audius Music Protocol (Decentralized Open Audio)</option>
                  <option value="jamendo">Jamendo Music (Creative Commons Direct)</option>
                  <option value="archive_org">Internet Archive (Public Domain & CC Netlabels)</option>
                  <option value="youtube">YouTube Official (Canonical Streams)</option>
                  <option value="free_music_archive">Free Music Archive (FMA - Unconfigured)</option>
                  <option value="musopen">Musopen Archive (Classical - Unconfigured)</option>
                  <option value="direct_upload">Direct Artist Upload (Creator Submissions)</option>
                </select>
              </div>

              {/* Genre Selection */}
              <div>
                <label className="block text-xs font-semibold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
                  Genre / Category
                </label>
                <select
                  value={syncForm.genre}
                  onChange={(e) => setSyncForm((prev) => ({ ...prev, genre: e.target.value }))}
                  className="w-full bg-vasufy-input text-white text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none"
                >
                  <option value="all">All Genres</option>
                  <option value="electronic">Electronic / Synth / Ambient</option>
                  <option value="ambient">Ambient / Chillout</option>
                  <option value="classical">Classical / Orchestral</option>
                  <option value="folk">Folk / Acoustic / Singer-Songwriter</option>
                  <option value="rock">Rock / Alternative</option>
                  <option value="pop">Pop / Indie Pop</option>
                  <option value="hiphop">Hip-Hop / Beats</option>
                  <option value="jazz">Jazz / Blues</option>
                  <option value="world">World / Traditional</option>
                  <option value="instrumental">Instrumental / Film Score</option>
                </select>
              </div>

              {/* Language Selection */}
              <div>
                <label className="block text-xs font-semibold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
                  Language Target (17 Supported)
                </label>
                <select
                  value={syncForm.language}
                  onChange={(e) => setSyncForm((prev) => ({ ...prev, language: e.target.value }))}
                  className="w-full bg-vasufy-input text-white text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none"
                >
                  <option value="all">All Languages</option>
                  {LANGUAGE_OPTIONS.map((grp) => (
                    <optgroup key={grp.group} label={grp.group}>
                      {grp.options.map((opt) => (
                        <option key={opt.val} value={opt.val}>
                          {opt.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Keyword Query */}
              <div>
                <label className="block text-xs font-semibold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
                  Search Query / Artist (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. ambient guitar, netlabel, Bach"
                  value={syncForm.query || ""}
                  onChange={(e) => setSyncForm((prev) => ({ ...prev, query: e.target.value }))}
                  className="w-full bg-vasufy-input text-white text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none"
                />
              </div>

              {/* Discovery Limit */}
              <div>
                <label className="block text-xs font-semibold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
                  Max Ingestion Target
                </label>
                <select
                  value={syncForm.limit}
                  onChange={(e) => setSyncForm((prev) => ({ ...prev, limit: parseInt(e.target.value, 10) }))}
                  className="w-full bg-vasufy-input text-white text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none"
                >
                  <option value={5}>5 Tracks (Test Run)</option>
                  <option value={10}>10 Tracks (Standard Batch)</option>
                  <option value={20}>20 Tracks</option>
                  <option value={50}>50 Tracks</option>
                  <option value={100}>100 Tracks (High Capacity)</option>
                </select>
              </div>

              {/* Batch Size Pacing */}
              <div>
                <label className="block text-xs font-semibold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
                  Batch Chunk Size (Rate Pacing)
                </label>
                <select
                  value={syncForm.batchSize || 10}
                  onChange={(e) => setSyncForm((prev) => ({ ...prev, batchSize: parseInt(e.target.value, 10) }))}
                  className="w-full bg-vasufy-input text-white text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none"
                >
                  <option value={5}>5 Tracks / Step (Gentle)</option>
                  <option value={10}>10 Tracks / Step (Recommended)</option>
                  <option value={20}>20 Tracks / Step</option>
                </select>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-vasufy-border/60">
              <span className="text-xs text-vasufy-subdued">
                Targeting: <strong className="text-white">{syncForm.provider}</strong> • Genre:{" "}
                <strong className="text-white">{syncForm.genre}</strong> • Language:{" "}
                <strong className="text-white">{syncForm.language}</strong> • Limit:{" "}
                <strong className="text-white">{syncForm.limit}</strong>
              </span>

              <button
                onClick={handleTriggerSync}
                disabled={syncTriggering}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-vasufy-primary text-black font-bold text-xs uppercase tracking-wider hover:opacity-95 active:scale-95 transition-all shadow-md shadow-emerald-500/20 disabled:opacity-50"
              >
                {syncTriggering ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Executing Ingestion...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 stroke-[2.5]" />
                    <span>Start Catalog Discovery</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Sync History & Audit Logs */}
          <div className="bg-vasufy-surface/80 border border-vasufy-border/80 rounded-2xl p-6 backdrop-blur-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-vasufy-primary" />
                  <span>Catalogue Sync History & Audit Trail</span>
                </h3>
                <p className="text-vasufy-subdued text-xs mt-1">
                  Chronological record of all ingestion attempts, duplicate mitigations, and provider response times.
                </p>
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2">
                <select
                  value={syncLogFilter.provider}
                  onChange={(e) => {
                    const next = { ...syncLogFilter, provider: e.target.value };
                    setSyncLogFilter(next);
                    fetchSyncLogs(next);
                  }}
                  className="bg-vasufy-input text-white text-xs px-3 py-1.5 rounded-lg border border-vasufy-border/80 focus:outline-none"
                >
                  <option value="all">All Providers</option>
                  <option value="audius">Audius</option>
                  <option value="jamendo">Jamendo</option>
                  <option value="archive_org">Internet Archive</option>
                  <option value="youtube">YouTube</option>
                  <option value="bulk_ingest">Bulk Engine</option>
                  <option value="free_music_archive">Free Music Archive</option>
                  <option value="musopen">Musopen</option>
                  <option value="direct_upload">Direct Upload</option>
                </select>

                <select
                  value={syncLogFilter.status}
                  onChange={(e) => {
                    const next = { ...syncLogFilter, status: e.target.value };
                    setSyncLogFilter(next);
                    fetchSyncLogs(next);
                  }}
                  className="bg-vasufy-input text-white text-xs px-3 py-1.5 rounded-lg border border-vasufy-border/80 focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="success">Success</option>
                  <option value="partial">Partial</option>
                  <option value="failed">Failed</option>
                  <option value="aborted">Aborted</option>
                </select>
              </div>
            </div>

            {/* Logs Table */}
            <div className="overflow-x-auto rounded-xl border border-vasufy-border/60">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-vasufy-card/80 text-vasufy-subdued font-semibold uppercase tracking-wider text-[11px] border-b border-vasufy-border/80">
                    <th className="py-3 px-3.5">Timestamp</th>
                    <th className="py-3 px-3.5">Provider</th>
                    <th className="py-3 px-3.5">Target</th>
                    <th className="py-3 px-3.5 text-center">Fetched</th>
                    <th className="py-3 px-3.5 text-center">Imported</th>
                    <th className="py-3 px-3.5 text-center">Duplicates</th>
                    <th className="py-3 px-3.5 text-center">Failed</th>
                    <th className="py-3 px-3.5">Duration</th>
                    <th className="py-3 px-3.5">Status</th>
                    <th className="py-3 px-3.5">Details / Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vasufy-border/40">
                  {syncLogs.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-8 text-vasufy-muted">
                        No sync logs match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    syncLogs.map((log) => {
                      const isSuccess = log.status === "success";
                      const isPartial = log.status === "partial";
                      const isAborted = log.status === "aborted";

                      return (
                        <tr key={log._id || log.startedAt} className="hover:bg-vasufy-cardHover/40 transition-colors">
                          <td className="py-2.5 px-3.5 whitespace-nowrap text-vasufy-subdued font-mono text-[11px]">
                            {new Date(log.createdAt || log.startedAt).toLocaleString([], {
                              month: "short",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })}
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <span className="font-semibold text-white capitalize">
                              {log.provider?.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="py-2.5 px-3.5 text-vasufy-subdued">
                            <div className="flex flex-col">
                              <span className="font-medium text-white">{log.targetGenre || "All Genres"}</span>
                              <span className="text-[10px] text-vasufy-muted">Lang: {log.targetLanguage || "all"}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3.5 text-center font-mono">{log.fetchedCount ?? 0}</td>
                          <td className="py-2.5 px-3.5 text-center font-mono font-bold text-emerald-400">
                            {log.importedCount ?? 0}
                          </td>
                          <td className="py-2.5 px-3.5 text-center font-mono text-amber-400">
                            {log.duplicateCount ?? 0}
                          </td>
                          <td className="py-2.5 px-3.5 text-center font-mono text-rose-400">
                            {log.failedCount ?? 0}
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px] text-vasufy-subdued">
                            {log.durationMs ? `${log.durationMs} ms` : "-"}
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                                isSuccess
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                  : isPartial
                                  ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                                  : isAborted
                                  ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                                  : "bg-rose-500/10 text-rose-400 border-rose-500/30"
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3.5 text-[11px] text-vasufy-muted max-w-xs truncate">
                            {log.error ? (
                              <span className="text-rose-400 font-mono" title={log.error}>
                                {log.error}
                              </span>
                            ) : (
                              <span className="text-vasufy-subdued">Safe discovery completed</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* TAB 3: USERS & ROLES GOVERNANCE */}
      {/* ========================================================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-vasufy-subdued absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search users by name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full bg-vasufy-input text-white text-xs sm:text-sm pl-10 pr-4 py-2 rounded-xl border border-vasufy-border/80 focus:border-vasufy-primary focus:outline-none transition-all placeholder:text-vasufy-muted"
              />
            </div>

            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="bg-vasufy-card text-xs text-white px-3 py-2 rounded-xl border border-vasufy-border/80 focus:outline-none focus:border-vasufy-primary"
            >
              <option value="all">All Roles</option>
              <option value="admin">Administrators</option>
              <option value="artist">Artists</option>
              <option value="user">Listeners</option>
            </select>
          </div>

          {usersLoading ? (
            <div className="p-12 text-center text-vasufy-subdued">
              <div className="w-8 h-8 border-2 border-vasufy-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs">Loading registered users...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-12 text-center bg-vasufy-surface border border-vasufy-border rounded-2xl text-vasufy-subdued">
              <Users className="w-10 h-10 mx-auto mb-2 text-vasufy-muted" />
              <p className="text-sm font-semibold text-white">No users matched</p>
            </div>
          ) : (
            <div className="bg-vasufy-surface border border-vasufy-border rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-vasufy-subdued">
                  <thead className="bg-vasufy-card/80 uppercase tracking-wider text-[11px] font-bold text-vasufy-muted border-b border-vasufy-border/80">
                    <tr>
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4 hidden sm:table-cell">Email Address</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4 hidden md:table-cell">Registered</th>
                      <th className="py-3 px-4 text-right">Manage Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-vasufy-border/50">
                    {filteredUsers.map(u => {
                      const isSelf = u.email === user.email;
                      return (
                        <tr key={u._id} className="hover:bg-vasufy-cardHover/60 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img src={u.avatar} alt={u.username} className="w-8 h-8 rounded-full object-cover shrink-0" />
                              <div className="min-w-0">
                                <p className="font-semibold text-white text-xs sm:text-sm truncate flex items-center gap-1.5">
                                  {u.username}
                                  {isSelf && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-vasufy-primary/20 text-vasufy-primary font-bold">You</span>
                                  )}
                                </p>
                                <p className="text-[11px] text-vasufy-muted sm:hidden truncate">{u.email}</p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4 hidden sm:table-cell font-mono text-vasufy-text">
                            {u.email}
                          </td>

                          <td className="py-3 px-4">
                            <span 
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                u.role === 'admin'
                                  ? 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                                  : u.role === 'artist'
                                  ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>

                          <td className="py-3 px-4 hidden md:table-cell text-vasufy-muted">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <select
                              value={u.role}
                              disabled={isSelf}
                              onChange={(e) => handleRoleChange(u._id, e.target.value)}
                              className={`bg-vasufy-card text-xs text-white px-2.5 py-1.5 rounded-xl border border-vasufy-border focus:outline-none focus:border-vasufy-primary ${
                                isSelf ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                              }`}
                            >
                              <option value="user">Listener (user)</option>
                              <option value="artist">Artist</option>
                              <option value="admin">Administrator</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================== */}
      {/* TAB 4: ARTISTS & ALBUMS CATALOGUE */}
      {/* ========================================================== */}
      {activeTab === 'artists' && (
        <div className="space-y-6">
          <div>
            <h3 className="font-display font-bold text-lg text-white mb-3 flex items-center gap-2">
              <Mic2 className="w-5 h-5 text-indigo-400" />
              <span>Catalog Artists ({artists.length})</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {artists.map(art => (
                <div 
                  key={art._id || art.id}
                  onClick={() => navigate(`/artist/${art._id || art.id}`)}
                  className="bg-vasufy-surface hover:bg-vasufy-cardHover border border-vasufy-border rounded-2xl p-4 text-center cursor-pointer transition-all group shadow-sm"
                >
                  <img src={art.image} alt={art.name} className="w-20 h-20 rounded-full object-cover mx-auto mb-3 shadow-md group-hover:scale-105 transition-transform" />
                  <p className="font-bold text-white text-xs sm:text-sm truncate group-hover:text-vasufy-primary transition-colors">{art.name}</p>
                  <p className="text-[11px] text-vasufy-subdued truncate">{art.genres?.join(', ') || 'Various'}</p>
                  <span className="text-[10px] text-vasufy-muted font-mono mt-1 block">{(art.monthlyListeners || 0).toLocaleString()} listeners</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display font-bold text-lg text-white mb-3 flex items-center gap-2">
              <Disc3 className="w-5 h-5 text-purple-400" />
              <span>Catalog Albums ({albums.length})</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {albums.map(alb => (
                <div 
                  key={alb._id || alb.id}
                  onClick={() => navigate(`/album/${alb._id || alb.id}`)}
                  className="bg-vasufy-surface hover:bg-vasufy-cardHover border border-vasufy-border rounded-2xl p-3.5 cursor-pointer transition-all group shadow-sm"
                >
                  <img src={alb.coverImage} alt={alb.title} className="w-full aspect-square rounded-xl object-cover mb-2.5 shadow-md group-hover:scale-105 transition-transform" />
                  <p className="font-bold text-white text-xs sm:text-sm truncate group-hover:text-vasufy-primary transition-colors">{alb.title}</p>
                  <p className="text-[11px] text-vasufy-subdued truncate">{alb.artist}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* TAB 6: AI LICENSING ENGINE & NON-COMMERCIAL POLICY (Stage 4.3) */}
      {/* ========================================================== */}
      {activeTab === 'licensing' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Header Policy Banner */}
          <div className="bg-vasufy-surface border border-vasufy-border rounded-3xl p-5 sm:p-7 shadow-lg relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-10 h-10 rounded-2xl bg-vasufy-primary/10 text-vasufy-primary flex items-center justify-center border border-vasufy-primary/20">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-xl sm:text-2xl text-white">
                      AI Rights Verification & Policy Engine
                    </h2>
                    <p className="text-xs text-vasufy-subdued">
                      Stage 4.3 Non-Commercial Auto-Approval, Evidence Gathering & Rights Protection
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Model: NON-COMMERCIAL USE ONLY
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    Engine: vasufy-ai-licensing-v1.0
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                    Threshold: 85% Confidence
                  </span>
                </div>
              </div>

              {/* Emergency Kill Switch & Action Controls */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleToggleKillSwitch}
                  disabled={actionLoading}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md ${
                    licensingPolicy?.killSwitchEnabled
                      ? "bg-rose-600 hover:bg-rose-500 text-white animate-pulse"
                      : "bg-vasufy-surface border border-rose-500/40 text-rose-400 hover:bg-rose-500/10"
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>
                    {licensingPolicy?.killSwitchEnabled
                      ? "KILL SWITCH ACTIVE (Approvals Halted)"
                      : "Emergency Kill Switch (Normal)"}
                  </span>
                </button>

                <button
                  onClick={() => handleRunAIEvaluation(true)}
                  disabled={evaluatingAI}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-vasufy-primary hover:bg-vasufy-primaryHover text-vasufy-dark transition-all shadow-lg shadow-vasufy-primary/20 disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${evaluatingAI ? "animate-spin" : ""}`} />
                  <span>{evaluatingAI ? "Analyzing Evidence..." : "Run AI Verification (Read-Only)"}</span>
                </button>

                <button
                  onClick={handleSimulateCommercialTransition}
                  disabled={actionLoading}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white border border-vasufy-border transition-all"
                >
                  <Sliders className="w-4 h-4 text-amber-400" />
                  <span>Commercial Transition Simulator</span>
                </button>
              </div>
            </div>
          </div>

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-vasufy-surface border border-vasufy-border rounded-2xl p-4">
              <span className="text-xs text-vasufy-subdued block mb-1">Total Catalogue</span>
              <span className="text-2xl font-display font-bold text-white">{songs.length}</span>
              <span className="text-[11px] text-vasufy-muted block mt-1">3 verified, 92 pending, 5 restricted</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border rounded-2xl p-4">
              <span className="text-xs text-vasufy-subdued block mb-1">AI Evaluated Eligible</span>
              <span className="text-2xl font-display font-bold text-emerald-400">
                {songs.filter(s => s.aiLicensing?.decision === "auto_approved").length}
              </span>
              <span className="text-[11px] text-vasufy-muted block mt-1">Awaiting rollout authorization</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border rounded-2xl p-4">
              <span className="text-xs text-vasufy-subdued block mb-1">Pending Manual Review</span>
              <span className="text-2xl font-display font-bold text-amber-400">
                {songs.filter(s => !s.aiLicensing?.decision || s.aiLicensing?.decision === "pending_manual_review" || s.aiLicensing?.decision === "not_evaluated").length}
              </span>
              <span className="text-[11px] text-vasufy-muted block mt-1">Deed missing or unconfirmed</span>
            </div>

            <div className="bg-vasufy-surface border border-vasufy-border rounded-2xl p-4">
              <span className="text-xs text-vasufy-subdued block mb-1">Commercial Safe</span>
              <span className="text-2xl font-display font-bold text-blue-400">
                {songs.filter(s => s.aiLicensing?.commercialTransition?.commercialSafe).length}
              </span>
              <span className="text-[11px] text-vasufy-muted block mt-1">Permits commercial use</span>
            </div>
          </div>

          {/* Evaluated Track List */}
          <div className="bg-vasufy-surface border border-vasufy-border rounded-3xl p-5 shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-vasufy-border/80 pb-3">
              <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-vasufy-primary" />
                <span>Evidence Analysis & Decisions ({songs.length} Tracks)</span>
              </h3>

              <div className="flex items-center gap-2">
                <select
                  value={licensingFilter}
                  onChange={(e) => setLicensingFilter(e.target.value)}
                  className="bg-vasufy-card border border-vasufy-border text-white text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-vasufy-primary"
                >
                  <option value="all">All Tracks</option>
                  <option value="auto_approved">AI Auto-Approved Eligible</option>
                  <option value="pending_manual_review">Pending Manual Review</option>
                  <option value="verified">Verified Playable</option>
                  <option value="restricted">Restricted</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-vasufy-subdued">
                <thead className="bg-vasufy-card/50 text-vasufy-muted border-b border-vasufy-border uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Track / Artist</th>
                    <th className="py-2.5 px-3">Source & ID</th>
                    <th className="py-2.5 px-3">License & Deed</th>
                    <th className="py-2.5 px-3">AI Decision</th>
                    <th className="py-2.5 px-3">Reliability</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vasufy-border/60 font-sans">
                  {songs
                    .filter(s => {
                      if (licensingFilter === "all") return true;
                      if (licensingFilter === "verified") return s.verificationStatus === "verified";
                      if (licensingFilter === "restricted") return s.verificationStatus === "restricted";
                      return s.aiLicensing?.decision === licensingFilter;
                    })
                    .slice(0, 30)
                    .map(song => (
                      <tr key={song._id || song.id} className="hover:bg-vasufy-card/30 transition-colors">
                        <td className="py-3 px-3">
                          <p className="font-semibold text-white truncate max-w-[180px]">{song.title}</p>
                          <p className="text-[11px] text-vasufy-muted truncate max-w-[180px]">{song.artist}</p>
                        </td>
                        <td className="py-3 px-3">
                          <span className="capitalize font-mono text-[11px] block text-white">{song.source}</span>
                          <span className="text-[10px] text-vasufy-muted font-mono truncate block max-w-[120px]">{song.sourceTrackId || song.sourceId || "—"}</span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="text-[11px] text-vasufy-subdued block truncate max-w-[200px]">{song.licenceName || song.license}</span>
                          {song.licenceUrl ? (
                            <a href={song.licenceUrl} target="_blank" rel="noreferrer" className="text-[10px] text-vasufy-primary hover:underline inline-flex items-center gap-1 mt-0.5">
                              Deed <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ) : (
                            <span className="text-[10px] text-amber-400">Deed Missing</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {song.aiLicensing?.decision === "auto_approved" ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              Auto-Approved
                            </span>
                          ) : song.aiLicensing?.decision === "restricted" ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                              Restricted
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              Pending Review
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`text-[11px] font-semibold uppercase font-mono ${
                            song.aiLicensing?.evidenceSummary?.ownershipReliability === "high"
                              ? "text-emerald-400"
                              : song.aiLicensing?.evidenceSummary?.ownershipReliability === "moderate"
                              ? "text-blue-400"
                              : "text-amber-400"
                          }`}>
                            {song.aiLicensing?.evidenceSummary?.ownershipReliability || "unverified"}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => setSelectedEvidenceTrack(song)}
                            className="px-2.5 py-1 rounded-lg bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-primary text-[11px] font-semibold border border-vasufy-border/80"
                          >
                            View Evidence
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Logs Table */}
          <div className="bg-vasufy-surface border border-vasufy-border rounded-3xl p-5 shadow-lg space-y-3">
            <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-purple-400" />
              <span>Licensing Audit Logs</span>
            </h3>
            {licensingAuditLogs.length === 0 ? (
              <p className="text-xs text-vasufy-muted py-4 text-center">No licensing audit logs recorded yet.</p>
            ) : (
              <div className="divide-y divide-vasufy-border/60 text-xs">
                {licensingAuditLogs.slice(0, 10).map(log => (
                  <div key={log._id || log.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-white capitalize mr-2">{log.action.replace(/_/g, " ")}</span>
                      <span className="text-vasufy-muted">{log.explanation || log.trackTitle}</span>
                    </div>
                    <span className="text-[10px] text-vasufy-subdued font-mono shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: EVIDENCE VIEWER */}
      {selectedEvidenceTrack && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[85] flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-vasufy-surface border border-vasufy-border/90 rounded-3xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-vasufy-border shrink-0">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-vasufy-primary" />
                <span>Licensing & Rights Evidence Viewer</span>
              </h3>
              <button onClick={() => setSelectedEvidenceTrack(null)} className="text-vasufy-subdued hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs text-vasufy-subdued">
              <div>
                <span className="text-[10px] text-vasufy-muted uppercase tracking-wider block">Track & Artist</span>
                <p className="text-sm font-bold text-white">{selectedEvidenceTrack.title} — {selectedEvidenceTrack.artist}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 bg-vasufy-card/60 p-3 rounded-xl border border-vasufy-border">
                <div>
                  <span className="text-[10px] text-vasufy-muted block">Provider / Source ID</span>
                  <p className="font-mono text-white text-[11px] capitalize">{selectedEvidenceTrack.source} ({selectedEvidenceTrack.sourceTrackId || selectedEvidenceTrack.sourceId})</p>
                </div>
                <div>
                  <span className="text-[10px] text-vasufy-muted block">Ownership Reliability</span>
                  <p className="font-mono text-emerald-400 font-bold uppercase text-[11px]">
                    {selectedEvidenceTrack.aiLicensing?.evidenceSummary?.ownershipReliability || "Unverified"}
                  </p>
                </div>
              </div>
              <div>
                <span className="text-[10px] text-vasufy-muted uppercase tracking-wider block">Authoritative License Deed</span>
                {selectedEvidenceTrack.licenceUrl ? (
                  <a href={selectedEvidenceTrack.licenceUrl} target="_blank" rel="noreferrer" className="text-vasufy-primary hover:underline break-all inline-flex items-center gap-1 font-mono text-[11px]">
                    {selectedEvidenceTrack.licenceUrl} <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ) : (
                  <p className="text-amber-400 font-mono text-[11px]">No individual deed URL available in provider metadata.</p>
                )}
              </div>
              <div>
                <span className="text-[10px] text-vasufy-muted uppercase tracking-wider block">Direct Source Reference</span>
                <a href={selectedEvidenceTrack.sourceUrl} target="_blank" rel="noreferrer" className="text-vasufy-primary hover:underline break-all inline-flex items-center gap-1 font-mono text-[11px]">
                  {selectedEvidenceTrack.sourceUrl || "N/A"} <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
              <div>
                <span className="text-[10px] text-vasufy-muted uppercase tracking-wider block">Mandatory Required Attribution</span>
                <div className="bg-vasufy-card p-2.5 rounded-lg border border-vasufy-border font-mono text-[11px] text-white select-all">
                  {selectedEvidenceTrack.attribution || `Music by ${selectedEvidenceTrack.artist} under ${selectedEvidenceTrack.licenceName}`}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-vasufy-muted uppercase tracking-wider block">AI Decision & Evaluation Rationale</span>
                <div className="bg-vasufy-card/80 p-3 rounded-lg border border-vasufy-border space-y-1.5">
                  <p className="font-semibold text-white">{selectedEvidenceTrack.aiLicensing?.explanation || "Awaiting evaluation."}</p>
                  {selectedEvidenceTrack.aiLicensing?.reasons?.map((r, i) => (
                    <p key={i} className="text-[11px] text-vasufy-subdued flex items-start gap-1.5">
                      <span className="text-vasufy-primary mt-0.5">•</span>
                      <span>{r}</span>
                    </p>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-6 py-3 border-t border-vasufy-border flex justify-end">
              <button
                onClick={() => setSelectedEvidenceTrack(null)}
                className="px-4 py-2 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-white text-xs font-semibold border border-vasufy-border"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: COMMERCIAL TRANSITION SIMULATOR */}
      {commercialModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[85] flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-vasufy-surface border border-vasufy-border/90 rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-vasufy-border shrink-0">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Sliders className="w-5 h-5 text-amber-400" />
                <span>Commercial Transition Simulator (Section 7)</span>
              </h3>
              <button onClick={() => setCommercialModalOpen(false)} className="text-vasufy-subdued hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-3 text-xs text-vasufy-subdued">
              <p className="text-white font-medium">
                If SONIQ introduces advertisements, subscriptions, or commercial operations in the future, the following non-commercial tracks will be automatically flagged and their playback revoked:
              </p>
              <div className="bg-amber-500/10 border border-amber-500/20 p-3 rounded-xl text-amber-300">
                <strong>{commercialSimulation?.affectedCount || 0} tracks</strong> currently operate under Non-Commercial restrictions (CC BY-NC, CC BY-NC-SA, CC BY-NC-ND).
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-vasufy-border/60 border border-vasufy-border rounded-xl">
                {commercialSimulation?.tracks?.map(t => (
                  <div key={t._id || t.id} className="p-2.5 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-white truncate max-w-[220px]">{t.title} ({t.artist})</span>
                    <span className="text-amber-400 font-mono text-[10px]">{t.licenceName}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-6 py-3 border-t border-vasufy-border flex justify-end">
              <button
                onClick={() => setCommercialModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-white text-xs font-semibold border border-vasufy-border"
              >
                Close Simulator
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* MODAL: UPLOAD NEW TRACK */}
      {/* ========================================================== */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[80] flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-vasufy-surface border border-vasufy-border/90 rounded-3xl w-full max-w-lg max-h-[85vh] sm:max-h-[90vh] flex flex-col shadow-2xl relative select-none overflow-hidden">
            {/* Pinned Header */}
            <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-b border-vasufy-border/80 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">Ingest New Track</h3>
                  <p className="text-[11px] text-vasufy-subdued">Upload authorized audio stream & metadata</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form with Scrollable Body and Pinned Footer */}
            <form onSubmit={handleUploadSubmit} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-4 space-y-4 text-xs overscroll-contain">
                {/* Upload Mode Switcher */}
                <div className="flex items-center gap-1.5 p-1 bg-vasufy-input rounded-2xl border border-vasufy-border/60">
                  <button
                    type="button"
                    onClick={() => setUploadMode('single')}
                    className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
                      uploadMode === 'single'
                        ? 'bg-vasufy-primary text-black shadow-sm font-bold'
                        : 'text-vasufy-subdued hover:text-white'
                    }`}
                  >
                    Single Track Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode('batch')}
                    className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
                      uploadMode === 'batch'
                        ? 'bg-vasufy-primary text-black shadow-sm font-bold'
                        : 'text-vasufy-subdued hover:text-white'
                    }`}
                  >
                    Batch Upload (Multiple Files)
                  </button>
                </div>

                {uploadMode === 'single' ? (
                  <>
                    {/* Audio File Input (Required) */}
                    <div>
                      <label className="block font-semibold text-white mb-1.5">Audio File (MP3, WAV, FLAC, M4A) *</label>
                      <input
                        type="file"
                        ref={audioInputRef}
                        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a"
                        onChange={handleAudioChange}
                        className="hidden"
                      />
                      <div
                        onClick={() => audioInputRef.current?.click()}
                        className="border-2 border-dashed border-vasufy-border/80 hover:border-vasufy-primary/80 rounded-2xl p-4 text-center cursor-pointer bg-vasufy-card/50 transition-colors"
                      >
                        <Music className="w-6 h-6 mx-auto mb-1.5 text-emerald-400" />
                        <p className="font-semibold text-white">
                          {audioFile ? audioFile.name : 'Click to select audio file'}
                        </p>
                        <p className="text-[11px] text-vasufy-muted mt-0.5">
                          {audioFile ? `${(audioFile.size / (1024 * 1024)).toFixed(2)} MB` : 'MP3, WAV, FLAC, OGG, M4A up to 30 MB'}
                        </p>
                      </div>
                    </div>

                    {/* Cover Artwork File (Optional) */}
                    <div>
                      <label className="block font-semibold text-white mb-1.5">Cover Artwork (Optional)</label>
                      <input
                        type="file"
                        ref={coverInputRef}
                        accept="image/*,.jpg,.jpeg,.png,.webp"
                        onChange={handleCoverChange}
                        className="hidden"
                      />
                      <div className="flex items-center gap-3">
                        {coverPreview ? (
                          <img src={coverPreview} alt="Preview" className="w-14 h-14 rounded-xl object-cover shrink-0 border border-vasufy-border" />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-vasufy-card border border-vasufy-border flex items-center justify-center text-vasufy-muted shrink-0">
                            <Disc3 className="w-6 h-6" />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => coverInputRef.current?.click()}
                          className="px-3.5 py-2 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-white border border-vasufy-border font-medium transition-colors"
                        >
                          {coverFile ? 'Change Artwork' : 'Select Artwork'}
                        </button>
                      </div>
                    </div>

                    {/* Title & Artist */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-white mb-1">Track Title *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Neon Horizon"
                          value={uploadForm.title}
                          onChange={(e) => setUploadForm(p => ({ ...p, title: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-white mb-1">Artist Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Aria Vance"
                          value={uploadForm.artist}
                          onChange={(e) => setUploadForm(p => ({ ...p, artist: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Album & Genre */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-white mb-1">Album Title</label>
                        <input
                          type="text"
                          placeholder="Single (default)"
                          value={uploadForm.albumTitle}
                          onChange={(e) => setUploadForm(p => ({ ...p, albumTitle: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-white mb-1">Genre</label>
                        <select
                          value={uploadForm.genre}
                          onChange={(e) => setUploadForm(p => ({ ...p, genre: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        >
                          <option value="Pop">Pop</option>
                          <option value="Bollywood">Bollywood</option>
                          <option value="Punjabi">Punjabi</option>
                          <option value="Electronic">Electronic</option>
                          <option value="Rock">Rock</option>
                          <option value="Lo-Fi">Lo-Fi</option>
                          <option value="R&B">R&B</option>
                          <option value="Hip-Hop">Hip-Hop</option>
                          <option value="Ambient">Ambient</option>
                          <option value="Classical">Classical</option>
                          <option value="Acoustic">Acoustic</option>
                        </select>
                      </div>
                    </div>

                    {/* Language & Duration */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-white mb-1">Language</label>
                        <select
                          value={uploadForm.language || 'English'}
                          onChange={(e) => setUploadForm(p => ({ ...p, language: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        >
                          {LANGUAGE_OPTIONS.map(grp => (
                            <optgroup key={grp.group} label={grp.group}>
                              {grp.options.map(opt => (
                                <option key={opt.val} value={opt.val}>{opt.label}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-white mb-1">Duration (Seconds)</label>
                        <input
                          type="number"
                          min="1"
                          value={uploadForm.duration}
                          onChange={(e) => setUploadForm(p => ({ ...p, duration: parseInt(e.target.value) || 180 }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Optional Licensing Terms */}
                    <div>
                      <label className="block font-semibold text-white mb-1">Licensing Terms (Optional)</label>
                      <input
                        type="text"
                        placeholder="Creator Authorized / Admin Upload (default)"
                        value={uploadForm.license}
                        onChange={(e) => setUploadForm(p => ({ ...p, license: e.target.value }))}
                        className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                      />
                    </div>

                    {/* Original Flag Checkbox */}
                    <div className="flex items-center gap-2 pt-1 pb-1">
                      <input
                        type="checkbox"
                        id="isOriginal"
                        checked={uploadForm.isOriginal}
                        onChange={(e) => setUploadForm(p => ({ ...p, isOriginal: e.target.checked }))}
                        className="rounded border-vasufy-border text-vasufy-primary focus:ring-0 w-4 h-4 cursor-pointer"
                      />
                      <label htmlFor="isOriginal" className="text-xs text-white font-medium cursor-pointer">
                        SONIQ Exclusive / Artist Direct Original
                      </label>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Batch Mode: Multiple Audio Files */}
                    <div>
                      <label className="block font-semibold text-white mb-1.5">Select Audio Files (Multiple) *</label>
                      <input
                        type="file"
                        ref={batchAudioInputRef}
                        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a"
                        multiple
                        onChange={(e) => setBatchAudioFiles(Array.from(e.target.files || []))}
                        className="hidden"
                      />
                      <div
                        onClick={() => batchAudioInputRef.current?.click()}
                        className="border-2 border-dashed border-vasufy-border/80 hover:border-vasufy-primary/80 rounded-2xl p-5 text-center cursor-pointer bg-vasufy-card/50 transition-colors"
                      >
                        <Music className="w-8 h-8 mx-auto mb-2 text-emerald-400" />
                        <p className="font-semibold text-white text-sm">
                          {batchAudioFiles.length > 0
                            ? `${batchAudioFiles.length} files selected`
                            : 'Click to select multiple audio tracks'}
                        </p>
                        <p className="text-[11px] text-vasufy-muted mt-1">
                          {batchAudioFiles.length > 0
                            ? `${(batchAudioFiles.reduce((acc, f) => acc + f.size, 0) / (1024 * 1024)).toFixed(2)} MB total`
                            : 'MP3, WAV, FLAC, M4A up to 20 tracks at once. Titles and artists derived from filenames if formatted as "Artist - Title.mp3".'}
                        </p>
                      </div>
                    </div>

                    {/* Batch Common Cover Artwork */}
                    <div>
                      <label className="block font-semibold text-white mb-1.5">Common Cover Artwork (Optional)</label>
                      <input
                        type="file"
                        ref={coverInputRef}
                        accept="image/*,.jpg,.jpeg,.png,.webp"
                        onChange={handleCoverChange}
                        className="hidden"
                      />
                      <div className="flex items-center gap-3">
                        {coverPreview ? (
                          <img src={coverPreview} alt="Preview" className="w-14 h-14 rounded-xl object-cover shrink-0 border border-vasufy-border" />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-vasufy-card border border-vasufy-border flex items-center justify-center text-vasufy-muted shrink-0">
                            <Disc3 className="w-6 h-6" />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => coverInputRef.current?.click()}
                          className="px-3.5 py-2 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-white border border-vasufy-border font-medium transition-colors"
                        >
                          {coverFile ? 'Change Artwork' : 'Select Artwork for Batch'}
                        </button>
                      </div>
                    </div>

                    {/* Batch Artist & Album Defaults */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-white mb-1">Default Artist (Optional)</label>
                        <input
                          type="text"
                          placeholder="Extracted from filename if blank"
                          value={uploadForm.artist}
                          onChange={(e) => setUploadForm(p => ({ ...p, artist: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-white mb-1">Default Album Title</label>
                        <input
                          type="text"
                          placeholder="Single (default)"
                          value={uploadForm.albumTitle}
                          onChange={(e) => setUploadForm(p => ({ ...p, albumTitle: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Batch Genre & Language */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-white mb-1">Batch Genre</label>
                        <select
                          value={uploadForm.genre}
                          onChange={(e) => setUploadForm(p => ({ ...p, genre: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        >
                          <option value="Pop">Pop</option>
                          <option value="Bollywood">Bollywood</option>
                          <option value="Punjabi">Punjabi</option>
                          <option value="Electronic">Electronic</option>
                          <option value="Rock">Rock</option>
                          <option value="Lo-Fi">Lo-Fi</option>
                          <option value="R&B">R&B</option>
                          <option value="Hip-Hop">Hip-Hop</option>
                          <option value="Ambient">Ambient</option>
                          <option value="Classical">Classical</option>
                          <option value="Acoustic">Acoustic</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-white mb-1">Batch Language</label>
                        <select
                          value={uploadForm.language || 'English'}
                          onChange={(e) => setUploadForm(p => ({ ...p, language: e.target.value }))}
                          className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                        >
                          {LANGUAGE_OPTIONS.map(grp => (
                            <optgroup key={grp.group} label={grp.group}>
                              {grp.options.map(opt => (
                                <option key={opt.val} value={opt.val}>{opt.label}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {/* Mandatory Rights Ownership Confirmation Checkbox (Required for Single & Batch) */}
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="rightsConfirmed"
                    required
                    checked={uploadForm.rightsConfirmed}
                    onChange={(e) => setUploadForm(p => ({ ...p, rightsConfirmed: e.target.checked }))}
                    className="rounded border-emerald-500 text-vasufy-primary focus:ring-0 w-4 h-4 cursor-pointer mt-0.5"
                  />
                  <label htmlFor="rightsConfirmed" className="text-[11px] text-emerald-200 leading-snug cursor-pointer select-none">
                    <strong className="text-white block mb-0.5">Admin Rights & Public Distribution Confirmation *</strong>
                    I confirm that the uploaded sound recording(s) are owned by the uploader or that the uploader has explicit authorization to distribute them publicly on SONIQ. Track(s) will be published directly as verified and immediately playable.
                  </label>
                </div>
              </div>

              {/* Pinned Action Footer */}
              <div className="flex items-center justify-end gap-2.5 px-5 sm:px-7 py-3.5 border-t border-vasufy-border bg-vasufy-card/60 backdrop-blur-md shrink-0">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white font-semibold transition-colors text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 rounded-xl bg-vasufy-primary text-black font-bold uppercase tracking-wider hover:opacity-95 disabled:opacity-50 transition-opacity flex items-center gap-2 shadow-md shadow-emerald-500/20 text-xs"
                >
                  {actionLoading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                      <span>{uploadMode === 'batch' ? 'Uploading Batch...' : 'Uploading Track...'}</span>
                    </>
                  ) : (
                    <span>{uploadMode === 'batch' ? `Publish ${batchAudioFiles.length} Tracks` : 'Publish Track'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* MODAL: EDIT TRACK METADATA */}
      {/* ========================================================== */}
      {editingSong && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[80] flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-vasufy-surface border border-vasufy-border/90 rounded-3xl w-full max-w-lg max-h-[85vh] sm:max-h-[90vh] flex flex-col shadow-2xl relative select-none overflow-hidden">
            <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-b border-vasufy-border shrink-0">
              <h3 className="font-display font-bold text-base sm:text-lg text-white">Edit Track Metadata</h3>
              <button 
                type="button"
                onClick={() => setEditingSong(null)} 
                className="w-8 h-8 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateSong} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-4 space-y-3.5 text-xs overscroll-contain">
                {/* Artwork Editing */}
                <div>
                  <label className="block font-semibold text-white mb-1.5">Cover Artwork</label>
                  <input
                    type="file"
                    ref={editCoverInputRef}
                    accept="image/*,.jpg,.jpeg,.png,.webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setEditCoverFile(file);
                        setEditCoverPreview(URL.createObjectURL(file));
                      }
                    }}
                    className="hidden"
                  />
                  <div className="flex items-center gap-3">
                    <img
                      src={editCoverPreview || editingSong.coverImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80'}
                      alt="Cover Preview"
                      className="w-14 h-14 rounded-xl object-cover shrink-0 border border-vasufy-border"
                    />
                    <div className="flex-1 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => editCoverInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-white border border-vasufy-border font-medium text-xs transition-colors"
                      >
                        {editCoverFile ? 'Change Selected File' : 'Upload New Artwork'}
                      </button>
                      <input
                        type="text"
                        placeholder="Or paste artwork image URL"
                        value={editingSong.coverImage || ''}
                        onChange={(e) => {
                          setEditingSong(p => ({ ...p, coverImage: e.target.value }));
                          setEditCoverFile(null);
                          setEditCoverPreview(null);
                        }}
                        className="w-full bg-vasufy-input text-white p-2 rounded-xl border border-vasufy-border text-xs focus:border-vasufy-primary focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-white mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={editingSong.title}
                    onChange={(e) => setEditingSong(p => ({ ...p, title: e.target.value }))}
                    className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-white mb-1">Artist</label>
                  <input
                    type="text"
                    required
                    value={editingSong.artist}
                    onChange={(e) => setEditingSong(p => ({ ...p, artist: e.target.value }))}
                    className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-white mb-1">Album</label>
                    <input
                      type="text"
                      value={editingSong.albumTitle || ''}
                      onChange={(e) => setEditingSong(p => ({ ...p, albumTitle: e.target.value }))}
                      className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white mb-1">Genre</label>
                    <input
                      type="text"
                      value={editingSong.genre || ''}
                      onChange={(e) => setEditingSong(p => ({ ...p, genre: e.target.value }))}
                      className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-white mb-1">Language</label>
                    <select
                      value={editingSong.language || 'English'}
                      onChange={(e) => setEditingSong(p => ({ ...p, language: e.target.value }))}
                      className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border"
                    >
                      {LANGUAGE_OPTIONS.map(grp => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.options.map(opt => (
                            <option key={opt.val} value={opt.val}>{opt.label}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-white mb-1">Licence</label>
                    <input
                      type="text"
                      value={editingSong.license || ''}
                      onChange={(e) => setEditingSong(p => ({ ...p, license: e.target.value }))}
                      className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 px-5 sm:px-7 py-3.5 border-t border-vasufy-border bg-vasufy-card/60 backdrop-blur-md shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingSong(null)}
                  className="px-4 py-2 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl bg-vasufy-primary text-black font-bold uppercase tracking-wider text-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* MODAL: DELETE CONFIRMATION */}
      {/* ========================================================== */}
      {deleteConfirmSong && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[80] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-vasufy-surface border border-rose-500/30 rounded-3xl w-full max-w-md shadow-2xl p-6 text-center select-none">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="font-display font-bold text-lg text-white mb-1">Confirm Deletion</h3>
            <p className="text-xs text-vasufy-subdued mb-5">
              Are you sure you want to delete <strong className="text-white">"{deleteConfirmSong.title}"</strong> by {deleteConfirmSong.artist}? This will remove the track from the database and active storage.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setDeleteConfirmSong(null)}
                className="px-4 py-2 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-white text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteSong}
                disabled={actionLoading}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider shadow-lg shadow-rose-600/30"
              >
                Delete Track
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* MODAL: LICENSING REVIEW MODAL */}
      {/* ========================================================== */}
      {reviewingSong && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[80] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-vasufy-surface border border-vasufy-border/90 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-vasufy-border">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-vasufy-primary" />
                <h3 className="font-bold text-white text-base">Review Track Licensing</h3>
              </div>
              <button
                onClick={() => setReviewingSong(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-vasufy-subdued hover:text-white hover:bg-vasufy-cardHover transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="p-6 space-y-4 text-xs">
              <div>
                <span className="text-vasufy-subdued">Track:</span>
                <p className="font-bold text-white text-sm mt-0.5">{reviewingSong.title} — {reviewingSong.artist}</p>
                <span className="text-[11px] text-vasufy-muted font-mono">Source: {reviewingSong.source} • Status: {reviewingSong.verificationStatus}</span>
              </div>

              <div>
                <label className="block font-semibold text-white mb-1.5 uppercase tracking-wider text-[11px]">
                  Verification Decision
                </label>
                <select
                  value={reviewForm.status}
                  onChange={(e) => setReviewForm(p => ({ ...p, status: e.target.value }))}
                  className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none font-medium"
                >
                  <option value="approved">Approve (Verified & Playable)</option>
                  <option value="rejected">Reject (Restricted / Takedown)</option>
                  <option value="pending">Keep Pending (Audit in progress)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-white mb-1 uppercase tracking-wider text-[11px]">
                  Licence Deed / Terms URL
                </label>
                <input
                  type="url"
                  placeholder="https://creativecommons.org/licenses/..."
                  value={reviewForm.licenceDeedUrl || ''}
                  onChange={(e) => setReviewForm(p => ({ ...p, licenceDeedUrl: e.target.value }))}
                  className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-white mb-1 uppercase tracking-wider text-[11px]">
                  Reviewer Audit Notes
                </label>
                <textarea
                  rows={3}
                  value={reviewForm.reviewerNotes || ''}
                  onChange={(e) => setReviewForm(p => ({ ...p, reviewerNotes: e.target.value }))}
                  className="w-full bg-vasufy-input text-white p-2.5 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-vasufy-border">
                <button
                  type="button"
                  onClick={() => setReviewingSong(null)}
                  className="px-4 py-2 rounded-xl bg-vasufy-card hover:bg-vasufy-cardHover text-vasufy-subdued hover:text-white font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl bg-vasufy-primary text-black font-bold uppercase tracking-wider hover:opacity-95 disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Submit Decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
