import mongoose from 'mongoose';
import { VENUE_CATEGORIES } from '../constants/roles.js';

const venueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Venue name is required'],
      unique: true,
      trim: true,
      maxlength: [120, 'Venue name cannot exceed 120 characters'],
    },
    category: {
      type: String,
      enum: {
        values: VENUE_CATEGORIES,
        message: 'Invalid venue category',
      },
      default: 'Seminar Hall',
      trim: true,
    },
    building: {
      type: String,
      required: [true, 'Building or block name is required'],
      trim: true,
    },
    capacity: {
      type: Number,
      required: [true, 'Venue capacity is required'],
      min: [1, 'Venue capacity must be at least 1'],
    },
    amenities: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

venueSchema.index({ isActive: 1 });

export const Venue = mongoose.model('Venue', venueSchema);
