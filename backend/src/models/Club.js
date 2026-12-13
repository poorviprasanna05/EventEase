import mongoose from 'mongoose';
import { CLUB_STATUS } from '../constants/roles.js';

const clubSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Club name is required'],
      unique: true,
      trim: true,
      maxlength: [120, 'Club name cannot exceed 120 characters'],
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Club description is required'],
      trim: true,
      maxlength: [1500, 'Description cannot exceed 1500 characters'],
    },
    contactEmail: {
      type: String,
      lowercase: true,
      trim: true,
    },
    logoUrl: {
      type: String,
      trim: true,
    },
    facultyCoordinatorName: {
      type: String,
      required: [true, 'Faculty coordinator name is required'],
      trim: true,
    },
    facultyCoordinatorEmail: {
      type: String,
      required: [true, 'Faculty coordinator email is required'],
      lowercase: true,
      trim: true,
    },
    adminUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Club coordinator user is required'],
    },
    status: {
      type: String,
      enum: Object.values(CLUB_STATUS),
      default: CLUB_STATUS.PENDING,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

clubSchema.index({ status: 1, department: 1 });
clubSchema.index({ adminUserId: 1 });

export const Club = mongoose.model('Club', clubSchema);
