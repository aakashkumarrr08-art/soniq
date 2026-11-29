import mongoose from 'mongoose';

const artistSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Artist name is required'],
      unique: true,
      trim: true,
      index: true,
    },
    bio: {
      type: String,
      default: '',
    },
    image: {
      type: String,
      required: [true, 'Artist profile image is required'],
    },
    headerImage: {
      type: String,
      default: '',
    },
    verified: {
      type: Boolean,
      default: true,
    },
    monthlyListeners: {
      type: Number,
      default: 0,
    },
    genres: [
      {
        type: String,
        trim: true,
      },
    ],
    albums: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Album',
      },
    ],
    popularTracks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Song',
      },
    ],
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

artistSchema.index({ name: 'text', genres: 'text' });

export const Artist = mongoose.model('Artist', artistSchema);
