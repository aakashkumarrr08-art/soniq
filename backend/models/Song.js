import mongoose from 'mongoose';

const songSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Song title is required'],
      trim: true,
      index: true,
    },
    artist: {
      type: String,
      required: [true, 'Artist name is required'],
      trim: true,
      index: true,
    },
    artistId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Artist',
      default: null,
      index: true,
    },
    album: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Album',
      default: null,
      index: true,
    },
    releaseDate: {
      type: Date,
      default: null,
    },
    albumTitle: {
      type: String,
      default: 'Single',
      trim: true,
    },
    duration: {
      type: Number,
      required: [true, 'Song duration in seconds is required'],
      min: 1,
    },
    durationFormatted: {
      type: String,
      default: '0:00',
    },
    audioUrl: {
      type: String,
      required: [
        function () {
          return this.permittedStreamingMethod !== 'official_youtube_embed';
        },
        'Audio URL is required for direct streaming tracks'
      ],
      default: '',
      trim: true,
    },
    streamUrl: {
      type: String,
      default: '',
      trim: true,
    },
    sourceUrl: {
      type: String,
      default: '',
      trim: true,
    },
    coverImage: {
      type: String,
      required: [true, 'Cover artwork image URL is required'],
      trim: true,
    },
    language: {
      type: String,
      default: 'English',
      trim: true,
      index: true,
    },
    genre: {
      type: String,
      required: [true, 'Genre is required'],
      trim: true,
      index: true,
    },
    category: {
      type: String,
      default: 'Bollywood Classics',
      trim: true,
      index: true,
    },
    plays: {
      type: Number,
      default: 0,
      index: true,
    },
    realPlays: {
      type: Number,
      default: 0,
      index: true,
    },
    demoPlays: {
      type: Number,
      default: 0,
    },
    likesCount: {
      type: Number,
      default: 0,
    },
    lyrics: {
      type: String,
      default: '',
    },
    source: {
      type: String,
      enum: ['admin_upload', 'jamendo', 'archive_org', 'audius', 'free_music_archive', 'musopen', 'direct_upload', 'original', 'youtube_official'],
      default: 'admin_upload',
      index: true,
    },
    sourceId: {
      type: String,
      default: null,
      index: true,
    },
    sourceTrackId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    license: {
      type: String,
      default: 'Creative Commons / Creator Authorized',
    },
    licenceName: {
      type: String,
      default: 'Creator Authorized / VASUFY Original',
      trim: true,
    },
    licenceUrl: {
      type: String,
      default: '',
      trim: true,
    },
    attribution: {
      type: String,
      default: '',
    },
    rightsConfirmed: {
      type: Boolean,
      default: false,
      index: true,
    },
    rightsConfirmedAt: {
      type: Date,
      default: null,
    },
    rightsConfirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isDirectAdminUpload: {
      type: Boolean,
      default: false,
      index: true,
    },
    downloadPermission: {
      type: Boolean,
      default: false,
    },
    verificationStatus: {
      type: String,
      enum: ['verified', 'pending', 'restricted', 'unverified'],
      default: 'pending',
      index: true,
    },
    playbackPermitted: {
      type: Boolean,
      default: false,
      index: true,
    },
    adminPlaybackEnabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    permittedStreamingMethod: {
      type: String,
      enum: ['direct_cdn_stream', 'creator_authorized', 'official_youtube_embed', 'none', 'unconfirmed'],
      default: 'unconfirmed',
      index: true,
    },
    youtubeVideoId: {
      type: String,
      default: null,
      trim: true,
    },
    youtubeChannel: {
      type: String,
      default: '',
      trim: true,
    },
    officialLabel: {
      type: String,
      default: '',
      trim: true,
    },
    isrc: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    embeddable: {
      type: Boolean,
      default: true,
      index: true,
    },
    youtubeMetadata: {
      videoId: { type: String, default: null },
      channelTitle: { type: String, default: '' },
      channelUrl: { type: String, default: '' },
      thumbnailUrl: { type: String, default: '' },
      embeddable: { type: Boolean, default: true },
      licensedContent: { type: Boolean, default: false },
      verifiedSource: { type: Boolean, default: false },
      verifiedAt: { type: Date, default: null },
      rawStatus: { type: String, default: 'unverified' },
    },
    playbackSources: {
      youtube: {
        enabled: { type: Boolean, default: true },
        videoId: { type: String, default: null, trim: true },
        status: { type: String, enum: ['available', 'unavailable', 'unverified', 'error'], default: 'available' },
        errorMessage: { type: String, default: null },
        lastCheckedAt: { type: Date, default: null },
      },
      directAudio: {
        enabled: { type: Boolean, default: true },
        audioUrl: { type: String, default: null, trim: true },
        status: { type: String, enum: ['available', 'unavailable', 'unverified', 'error'], default: 'available' },
        errorMessage: { type: String, default: null },
        lastCheckedAt: { type: Date, default: null },
      },
      preferredSource: {
        type: String,
        enum: ['auto', 'youtube', 'direct_audio'],
        default: 'auto',
      },
    },
    licensingNotes: {
      type: String,
      default: '',
      trim: true,
    },
    licensingReview: {
      status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending',
        index: true,
      },
      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      reviewedAt: {
        type: Date,
        default: null,
      },
      reviewerNotes: {
        type: String,
        default: '',
        trim: true,
      },
      evidenceUrl: {
        type: String,
        default: '',
        trim: true,
      },
      licenceDeedUrl: {
        type: String,
        default: '',
        trim: true,
      },
      sourceUrl: {
        type: String,
        default: '',
        trim: true,
      },
    },
    aiLicensing: {
      decision: {
        type: String,
        enum: ['auto_approved', 'pending_manual_review', 'restricted', 'not_evaluated'],
        default: 'not_evaluated',
        index: true,
      },
      evaluatedAt: {
        type: Date,
        default: null,
      },
      engineVersion: {
        type: String,
        default: 'vasufy-ai-licensing-v1.0',
      },
      confidenceScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 1,
      },
      explanation: {
        type: String,
        default: '',
      },
      reasons: [{ type: String }],
      evidenceSummary: {
        sourceMetadataRetrieved: { type: Boolean, default: false },
        deedRetrieved: { type: Boolean, default: false },
        authorAttributionVerified: { type: Boolean, default: false },
        ownershipReliability: {
          type: String,
          enum: ['high', 'moderate', 'low', 'unverified'],
          default: 'unverified',
        },
        streamingPermitted: { type: Boolean, default: false },
        redistributionPermitted: { type: Boolean, default: false },
        commercialPermitted: { type: Boolean, default: false },
        derivativePermitted: { type: Boolean, default: false },
        shareAlikeRequired: { type: Boolean, default: false },
        attributionRequired: { type: Boolean, default: false },
        retrievalTimestamp: { type: Date, default: null },
      },
      commercialTransition: {
        nonCommercialOnly: { type: Boolean, default: false, index: true },
        commercialSafe: { type: Boolean, default: false },
        flaggedForCommercialRevocation: { type: Boolean, default: false },
        revocationTrigger: { type: String, default: 'automatic_flag_on_commercial_transition' },
      },
    },
    tags: [
      {
        type: String,
        lowercase: true,
        trim: true,
      },
    ],
    isOriginal: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        if (ret._id) ret.id = ret._id.toString();
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (doc, ret) => {
        if (ret._id) ret.id = ret._id.toString();
        return ret;
      },
    },
  }
);

// Pre-save synchronization hook ensuring backwards compatibility between legacy & new fields
songSchema.pre('save', function (next) {
  if (this.sourceTrackId && !this.sourceId) {
    this.sourceId = this.sourceTrackId;
  } else if (this.sourceId && !this.sourceTrackId) {
    this.sourceTrackId = this.sourceId;
  }

  if (this.audioUrl && !this.streamUrl) {
    this.streamUrl = this.audioUrl;
  } else if (this.streamUrl && !this.audioUrl) {
    this.audioUrl = this.streamUrl;
  }

  if (this.license && !this.licenceName) {
    this.licenceName = this.license;
  } else if (this.licenceName && !this.license) {
    this.license = this.licenceName;
  }

  next();
});

// Full-text search index across title, artist, albumTitle, genre, and language
songSchema.index(
  { title: 'text', artist: 'text', albumTitle: 'text', genre: 'text' },
  { default_language: 'none', language_override: 'none' }
);

// Compound deduplication index for imported tracks
songSchema.index({ source: 1, sourceTrackId: 1 }, { unique: true, partialFilterExpression: { sourceTrackId: { $type: 'string' } } });
songSchema.index({ source: 1, sourceId: 1 }, { partialFilterExpression: { sourceId: { $type: 'string' } } });
songSchema.index({ youtubeVideoId: 1 }, { partialFilterExpression: { youtubeVideoId: { $type: 'string' } } });

// Performance indexes for ranking & filtering
songSchema.index({ genre: 1, plays: -1 });
songSchema.index({ language: 1, plays: -1 });

export const Song = mongoose.model('Song', songSchema);
