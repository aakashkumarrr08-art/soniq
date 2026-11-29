import mongoose from 'mongoose';

const albumSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Album title is required'],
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
    coverImage: {
      type: String,
      required: [true, 'Album cover artwork is required'],
    },
    releaseDate: {
      type: Date,
      default: null,
    },
    genre: {
      type: String,
      default: 'Various',
      trim: true,
    },
    songs: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Song',
      },
    ],
    totalTracks: {
      type: Number,
      default: 0,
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

albumSchema.index({ title: 'text', artist: 'text' });

export const Album = mongoose.model('Album', albumSchema);
