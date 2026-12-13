import mongoose from 'mongoose';
import { EVENT_STATUS } from '../constants/roles.js';

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      maxlength: [160, 'Event title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
      trim: true,
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Event category is required'],
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    clubId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Club',
      required: [true, 'Club is required'],
    },
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: [true, 'Venue is required'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator user is required'],
    },
    facultyCoordinatorName: {
      type: String,
      required: [true, 'Faculty coordinator name is required'],
      trim: true,
    },
    posterUrl: {
      type: String,
      trim: true,
      default: null,
    },
    startTime: {
      type: Date,
      required: [true, 'Start time is required'],
    },
    endTime: {
      type: Date,
      required: [true, 'End time is required'],
      validate: {
        validator(value) {
          return this.startTime && value > this.startTime;
        },
        message: 'End time must be strictly after start time',
      },
    },
    registrationDeadline: {
      type: Date,
      validate: {
        validator(value) {
          if (!value || !this.startTime) return true;
          return value <= this.startTime;
        },
        message: 'Registration deadline cannot be after event start time',
      },
    },
    isCollegeWideExclusive: {
      type: Boolean,
      default: false,
    },
    capacity: {
      type: Number,
      required: [true, 'Participant capacity is required'],
      min: [1, 'Event capacity must be at least 1'],
    },
    registeredCount: {
      type: Number,
      default: 0,
      min: [0, 'Registered count cannot be negative'],
    },
    status: {
      type: String,
      enum: Object.values(EVENT_STATUS),
      default: EVENT_STATUS.CONFIRMED,
    },
    cancelledAt: {
      type: Date,
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    cancellationReason: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

eventSchema.index({ venueId: 1, status: 1, startTime: 1, endTime: 1 });
eventSchema.index({ isCollegeWideExclusive: 1, status: 1, startTime: 1, endTime: 1 });
eventSchema.index({ clubId: 1, startTime: -1 });
eventSchema.index({ department: 1, startTime: -1 });
eventSchema.index({ status: 1, startTime: 1 });

export const Event = mongoose.model('Event', eventSchema);
