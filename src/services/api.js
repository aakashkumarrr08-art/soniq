import axios from 'axios';

const rawApiUrl = import.meta.env?.VITE_API_URL;
const API_BASE = rawApiUrl
  ? `${rawApiUrl.replace(/\/+$/, '')}/api`
  : '/api';

export const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to inject JWT token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('vasufy_auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Auth APIs
export const authAPI = {
  register: async (username, email, password) => {
    const res = await apiClient.post('/auth/register', { username, email, password });
    return res.data;
  },
  login: async (email, password) => {
    const res = await apiClient.post('/auth/login', { email, password });
    return res.data;
  },
  getMe: async () => {
    const res = await apiClient.get('/auth/me');
    return res.data;
  },
  updateProfile: async (data) => {
    const res = await apiClient.put('/auth/profile', data);
    return res.data;
  },
};

// Songs / Tracks APIs
export const songsAPI = {
  getSongs: async (params = {}) => {
    const res = await apiClient.get('/songs', { params });
    return res.data;
  },
  getNewReleases: async (params = {}) => {
    const res = await apiClient.get('/songs/new-releases', { params });
    return res.data;
  },
  getGenres: async () => {
    const res = await apiClient.get('/songs/genres');
    return res.data;
  },
  getLanguages: async () => {
    const res = await apiClient.get('/songs/languages');
    return res.data;
  },
  getTrending: async (_params = {}) => {
    const res = await apiClient.get('/songs/trending');
    return res.data;
  },
  getDiscovery: async () => {
    const res = await apiClient.get('/songs/discovery');
    return res.data;
  },
  unifiedSearch: async (params = {}) => {
    const res = await apiClient.get('/songs/unified-search', { params });
    return res.data;
  },
  verifyStream: async (params = {}) => {
    const res = await apiClient.get('/songs/verify-stream', { params });
    return res.data;
  },
  search: async (query) => {
    const res = await apiClient.get('/songs/search', { params: { q: query } });
    return res.data;
  },
  getById: async (id) => {
    const res = await apiClient.get(`/songs/${id}`);
    return res.data;
  },
  play: async (id) => {
    if (!id || typeof id !== 'string') return null;
    const cleanId = id.trim();
    // Guard against synthetic client-side IDs (e.g., track-1..track-8, mock-*, temp-*, local-*)
    if (/^(track-\d+|mock-|temp-|client-|local-)/i.test(cleanId)) {
      return { success: true, skipped: true, reason: 'synthetic_id' };
    }
    const res = await apiClient.post(`/songs/${encodeURIComponent(cleanId)}/play`);
    return res.data;
  },
};

// Artists APIs
export const artistsAPI = {
  getArtists: async (params = {}) => {
    const res = await apiClient.get('/artists', { params });
    return res.data;
  },
  getById: async (id) => {
    const res = await apiClient.get(`/artists/${id}`);
    return res.data;
  },
  toggleFollow: async (id) => {
    const res = await apiClient.post(`/artists/${id}/follow`);
    return res.data;
  },
  checkFollowing: async (id) => {
    const res = await apiClient.get(`/artists/${id}/following`);
    return res.data;
  },
};

// Albums APIs
export const albumsAPI = {
  getAlbums: async (params = {}) => {
    const res = await apiClient.get('/albums', { params });
    return res.data;
  },
  getById: async (id) => {
    const res = await apiClient.get(`/albums/${id}`);
    return res.data;
  },
};

// Playlists APIs
export const playlistsAPI = {
  getPlaylists: async () => {
    const res = await apiClient.get('/playlists');
    return res.data;
  },
  getById: async (id) => {
    const res = await apiClient.get(`/playlists/${id}`);
    return res.data;
  },
  create: async (data) => {
    const res = await apiClient.post('/playlists', data);
    return res.data;
  },
  update: async (id, data) => {
    const res = await apiClient.put(`/playlists/${id}`, data);
    return res.data;
  },
  delete: async (id) => {
    const res = await apiClient.delete(`/playlists/${id}`);
    return res.data;
  },
  addSong: async (id, songId) => {
    const res = await apiClient.post(`/playlists/${id}/songs`, { songId });
    return res.data;
  },
  removeSong: async (id, songId) => {
    const res = await apiClient.delete(`/playlists/${id}/songs/${songId}`);
    return res.data;
  },
};

// Favourites APIs
export const favouritesAPI = {
  toggle: async (songId) => {
    const res = await apiClient.post(`/favourites/${songId}`);
    return res.data;
  },
  getUserFavourites: async () => {
    const res = await apiClient.get('/favourites');
    return res.data;
  },
};

// User Library & History APIs
export const usersAPI = {
  getLibrary: async () => {
    const res = await apiClient.get('/users/library');
    return res.data;
  },
  getHistory: async () => {
    const res = await apiClient.get('/users/history');
    return res.data;
  },
};

// Admin APIs
export const adminAPI = {
  getHealth: async () => {
    const res = await apiClient.get('/health');
    return res.data;
  },
  getStats: async () => {
    const res = await apiClient.get('/admin/stats');
    return res.data;
  },
  uploadTrack: async (formData) => {
    const res = await apiClient.post('/admin/tracks/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
  uploadBatchTracks: async (formData) => {
    const res = await apiClient.post('/admin/tracks/upload-batch', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
  updateTrack: async (id, data) => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    const res = await apiClient.put(`/admin/tracks/${id}`, data, isFormData ? {
      headers: { 'Content-Type': 'multipart/form-data' },
    } : {});
    return res.data;
  },
  deleteTrack: async (id) => {
    const res = await apiClient.delete(`/admin/tracks/${id}`);
    return res.data;
  },
  getUsers: async (params = {}) => {
    const res = await apiClient.get('/admin/users', { params });
    return res.data;
  },
  updateUserRole: async (id, role) => {
    const res = await apiClient.put(`/admin/users/${id}/role`, { role });
    return res.data;
  },
  triggerSeed: async () => {
    const res = await apiClient.post('/admin/seed');
    return res.data;
  },
  getSyncStatus: async (provider) => {
    const res = await apiClient.get('/admin/sync/status', { params: { provider } });
    return res.data;
  },
  getSyncDashboard: async () => {
    const res = await apiClient.get('/admin/sync/dashboard');
    return res.data;
  },
  startSync: async (data) => {
    const res = await apiClient.post('/admin/sync/start', data);
    return res.data;
  },
  startBulkSync: async (data) => {
    const res = await apiClient.post('/admin/sync/bulk-start', data);
    return res.data;
  },
  pauseBulkSync: async () => {
    const res = await apiClient.post('/admin/sync/pause');
    return res.data;
  },
  resumeBulkSync: async () => {
    const res = await apiClient.post('/admin/sync/resume');
    return res.data;
  },
  stopBulkSync: async () => {
    const res = await apiClient.post('/admin/sync/stop');
    return res.data;
  },
  retryFailedSync: async () => {
    const res = await apiClient.post('/admin/sync/retry-failed');
    return res.data;
  },
  getSyncLogs: async (params = {}) => {
    const res = await apiClient.get('/admin/sync/logs', { params });
    return res.data;
  },
  getLicensingTracks: async (params = {}) => {
    const res = await apiClient.get('/admin/licensing/tracks', { params });
    return res.data;
  },
  getLicensingSummary: async () => {
    const res = await apiClient.get('/admin/licensing/summary');
    return res.data;
  },
  reviewTrackLicensing: async (id, data) => {
    const res = await apiClient.post(`/admin/licensing/review/${id}`, data);
    return res.data;
  },
  getLicensingPolicy: async () => {
    const res = await apiClient.get("/admin/licensing/policy");
    return res.data;
  },
  updateLicensingPolicy: async (data) => {
    const res = await apiClient.put("/admin/licensing/policy", data);
    return res.data;
  },
  runAILicensingEvaluation: async (data = { dryRun: true }) => {
    const res = await apiClient.post("/admin/licensing/evaluate", data);
    return res.data;
  },
  getLicensingAuditLogs: async (params = {}) => {
    const res = await apiClient.get("/admin/licensing/audit-logs", { params });
    return res.data;
  },
  triggerCommercialTransition: async (data = { execute: false }) => {
    const res = await apiClient.post("/admin/licensing/commercial-transition", data);
    return res.data;
  },
  getPlaybackMode: async () => {
    const res = await apiClient.get("/admin/playback-mode");
    return res.data;
  },
  updatePlaybackMode: async (mode) => {
    const res = await apiClient.put("/admin/playback-mode", { mode });
    return res.data;
  },
  toggleSongPlayback: async (id, enabled) => {
    const res = await apiClient.put(`/admin/songs/${id}/playback-toggle`, { enabled });
    return res.data;
  },
  bulkToggleSongPlayback: async (songIds, enabled) => {
    const res = await apiClient.post("/admin/songs/bulk-playback-toggle", { songIds, enabled });
    return res.data;
  },
  getPlaybackSources: async (params = {}) => {
    const res = await apiClient.get('/admin/songs/playback-sources', { params });
    return res.data;
  },
  updatePlaybackSource: async (id, data) => {
    const res = await apiClient.put(`/admin/songs/${id}/playback-source`, data);
    return res.data;
  },
  validateSongSource: async (id, source) => {
    const res = await apiClient.post(`/admin/songs/${id}/validate-source`, { source });
    return res.data;
  },
  getHindiDiscoveryStatus: async () => {
    const res = await apiClient.get('/admin/hindi-discovery/status');
    return res.data;
  },
  discoverHindiCandidates: async (data = {}) => {
    const res = await apiClient.post('/admin/hindi-discovery/discover', data);
    return res.data;
  },
  validateHindiCandidatesSample: async (data = {}) => {
    const res = await apiClient.post('/admin/hindi-discovery/validate-sample', data);
    return res.data;
  },
  importHindiCandidatesBatch: async (data = {}) => {
    const res = await apiClient.post('/admin/hindi-discovery/import-batch', data);
    return res.data;
  },
};
