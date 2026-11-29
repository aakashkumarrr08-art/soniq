import mongoose from 'mongoose';

const favouriteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    song: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Song',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

favouriteSchema.index({ user: 1, song: 1 }, { unique: true });

export const Favourite = mongoose.model('Favourite', favouriteSchema);
