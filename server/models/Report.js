import mongoose from 'mongoose';
import {
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES
} from '../constants/domain.js';

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    targetType: {
      type: String,
      enum: REPORT_TARGET_TYPES,
      required: true
    },
    targetDonation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      default: null
    },
    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    targetDelivery: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Delivery',
      default: null
    },
    reason: {
      type: String,
      enum: REPORT_REASONS,
      required: true
    },
    description: {
      type: String,
      required: [true, 'Report description is required'],
      trim: true,
      minlength: [10, 'Please provide at least 10 characters of detail'],
      maxlength: [1500, 'Description cannot exceed 1500 characters']
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: 'open',
      index: true
    },
    adminNotes: {
      type: String,
      trim: true,
      default: ''
    },
    actionTaken: {
      type: String,
      trim: true,
      default: ''
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ targetType: 1, status: 1 });

const Report = mongoose.model('Report', reportSchema);
export default Report;
