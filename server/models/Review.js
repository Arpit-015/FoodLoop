import mongoose from 'mongoose';
import { ROLES } from '../constants/domain.js';

const reviewRoles = [ROLES.DONOR, ROLES.NGO, ROLES.VOLUNTEER];

const reviewSchema = new mongoose.Schema(
  {
    donation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
      index: true
    },
    delivery: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Delivery',
      default: null
    },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DonationRequest',
      default: null
    },
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reviewee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    reviewerRole: {
      type: String,
      enum: reviewRoles,
      required: true
    },
    revieweeRole: {
      type: String,
      enum: reviewRoles,
      required: true
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5']
    },
    foodQualityRating: {
      type: Number,
      min: 1,
      max: 5,
      default: null
    },
    timelinessRating: {
      type: Number,
      min: 1,
      max: 5,
      default: null
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, 'Comment cannot exceed 1000 characters'],
      default: ''
    }
  },
  {
    timestamps: true
  }
);

reviewSchema.index({ donation: 1, reviewer: 1, reviewee: 1 }, { unique: true });

const Review = mongoose.model('Review', reviewSchema);
export default Review;
