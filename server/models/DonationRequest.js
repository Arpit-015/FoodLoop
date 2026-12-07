import mongoose from 'mongoose';
import { REQUEST_STATUSES } from '../constants/domain.js';

const donationRequestSchema = new mongoose.Schema(
  {
    donation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
      index: true
    },
    ngo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    requestedQuantity: {
      type: Number,
      required: [true, 'Requested quantity is required'],
      min: [1, 'Requested quantity must be at least 1']
    },
    approvedQuantity: {
      type: Number,
      min: [0, 'Approved quantity cannot be negative'],
      default: 0
    },
    status: {
      type: String,
      enum: Object.values(REQUEST_STATUSES),
      default: REQUEST_STATUSES.PENDING,
      index: true
    },
    purposeNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Purpose note cannot exceed 500 characters'],
      default: ''
    },
    beneficiaryCount: {
      type: Number,
      min: [1, 'Beneficiary count must be at least 1'],
      default: 1
    },
    needsVolunteerDelivery: {
      type: Boolean,
      default: true
    },
    donorResponseNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Response note cannot exceed 500 characters'],
      default: ''
    },
    matchScoreSnapshot: {
      totalScore: { type: Number, min: 0, max: 100, default: null },
      distanceScore: { type: Number, min: 0, max: 100, default: null },
      quantityScore: { type: Number, min: 0, max: 100, default: null },
      deadlineScore: { type: Number, min: 0, max: 100, default: null },
      preferenceScore: { type: Number, min: 0, max: 100, default: null },
      distanceKm: { type: Number, min: 0, default: null },
      explanation: { type: String, trim: true, default: '' }
    },
    respondedAt: {
      type: Date,
      default: null
    },
    receiptConfirmedByNgo: {
      type: Boolean,
      default: false
    },
    receiptConfirmedAt: {
      type: Date,
      default: null
    },
    receiptSafetyFeedback: {
      type: String,
      trim: true,
      maxlength: [500, 'Feedback cannot exceed 500 characters'],
      default: ''
    }
  },
  {
    timestamps: true
  }
);

donationRequestSchema.index(
  { donation: 1, ngo: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: [REQUEST_STATUSES.PENDING, REQUEST_STATUSES.APPROVED] }
    }
  }
);
donationRequestSchema.index({ ngo: 1, status: 1, createdAt: -1 });
donationRequestSchema.index({ donor: 1, status: 1, createdAt: -1 });

const DonationRequest = mongoose.model('DonationRequest', donationRequestSchema);
export default DonationRequest;
