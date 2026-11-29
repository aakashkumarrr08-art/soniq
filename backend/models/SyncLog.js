import mongoose from 'mongoose';

const syncLogSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      enum: ['jamendo', 'archive_org', 'audius', 'youtube', 'free_music_archive', 'musopen', 'direct_upload', 'manual_seed', 'test_mock', 'bulk_ingest'],
      default: 'jamendo',
      index: true,
    },
    status: {
      type: String,
      enum: ['success', 'partial', 'failed', 'aborted'],
      default: 'success',
      index: true,
    },
    targetLanguage: {
      type: String,
      default: 'all',
      trim: true,
    },
    targetGenre: {
      type: String,
      default: 'all',
      trim: true,
    },
    requestedLimit: {
      type: Number,
      default: 10,
    },
    fetchedCount: {
      type: Number,
      default: 0,
    },
    importedCount: {
      type: Number,
      default: 0,
    },
    duplicateCount: {
      type: Number,
      default: 0,
    },
    failedCount: {
      type: Number,
      default: 0,
    },
    error: {
      type: String,
      default: '',
    },
    errorCode: {
      type: String,
      default: null,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

syncLogSchema.index({ createdAt: -1 });

export const SyncLog = mongoose.model('SyncLog', syncLogSchema);
