import mongoose from 'mongoose';

const bookingLockSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    lockVersion: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

export const BookingLock = mongoose.model('BookingLock', bookingLockSchema);
