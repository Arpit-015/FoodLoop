import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Donation from '../models/Donation.js';
import DonationRequest from '../models/DonationRequest.js';
import Delivery from '../models/Delivery.js';
import User from '../models/User.js';
import {
  DELIVERY_STATUSES,
  DONATION_STATUSES,
  REQUEST_STATUSES,
  ROLES
} from '../constants/domain.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';

async function recalculateUserRating(userId) {
  const stats = await Review.aggregate([
    { $match: { reviewee: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: '$reviewee',
        avgRating: { $avg: '$rating' },
        totalRatings: { $sum: 1 }
      }
    }
  ]);

  if (stats.length > 0) {
    await User.updateOne(
      { _id: userId },
      {
        $set: {
          averageRating: Math.round(stats[0].avgRating * 100) / 100,
          totalRatings: stats[0].totalRatings
        }
      }
    );
  }
}

export const createReview = asyncHandler(async (req, res) => {
  const {
    donationId,
    revieweeId,
    deliveryId = null,
    requestId = null,
    rating,
    foodQualityRating = null,
    timelinessRating = null,
    comment = ''
  } = req.body;

  const reviewerId = req.user._id.toString();
  if (reviewerId === revieweeId) {
    throw new AppError(400, 'You cannot review yourself.', 'SELF_REVIEW_NOT_ALLOWED');
  }

  const [donation, reviewee, fulfilledRequests, completedDeliveries] = await Promise.all([
    Donation.findById(donationId),
    User.findById(revieweeId),
    DonationRequest.find({
      donation: donationId,
      status: REQUEST_STATUSES.FULFILLED
    }).lean(),
    Delivery.find({
      donation: donationId,
      status: DELIVERY_STATUSES.DELIVERED
    }).lean()
  ]);

  if (!donation) {
    throw new AppError(404, 'Donation not found.', 'NOT_FOUND');
  }
  if (!reviewee || ![ROLES.DONOR, ROLES.NGO, ROLES.VOLUNTEER].includes(reviewee.role)) {
    throw new AppError(404, 'Reviewee user not found.', 'NOT_FOUND');
  }

  const isCompleted =
    donation.status === DONATION_STATUSES.DELIVERED ||
    fulfilledRequests.length > 0 ||
    completedDeliveries.length > 0;

  if (!isCompleted) {
    throw new AppError(
      400,
      'Reviews can only be submitted after delivery or receipt is completed.',
      'DELIVERY_NOT_COMPLETED'
    );
  }

  const participantIds = new Set([donation.donor.toString()]);
  fulfilledRequests.forEach((r) => participantIds.add(r.ngo.toString()));
  completedDeliveries.forEach((d) => {
    participantIds.add(d.ngo.toString());
    if (d.volunteer) participantIds.add(d.volunteer.toString());
  });

  if (!participantIds.has(reviewerId) || !participantIds.has(revieweeId)) {
    throw new AppError(
      403,
      'Both reviewer and reviewee must be completed participants of this donation.',
      'NOT_A_PARTICIPANT'
    );
  }

  const existing = await Review.findOne({
    donation: donationId,
    reviewer: reviewerId,
    reviewee: revieweeId
  });
  if (existing) {
    throw new AppError(
      409,
      'You have already submitted a review for this participant on this donation.',
      'DUPLICATE_REVIEW'
    );
  }

  const review = await Review.create({
    donation: donationId,
    delivery: deliveryId,
    request: requestId,
    reviewer: reviewerId,
    reviewee: revieweeId,
    reviewerRole: req.user.role,
    revieweeRole: reviewee.role,
    rating: Number(rating),
    foodQualityRating: foodQualityRating ? Number(foodQualityRating) : null,
    timelinessRating: timelinessRating ? Number(timelinessRating) : null,
    comment: comment.trim()
  });

  await recalculateUserRating(revieweeId);

  const populated = await Review.findById(review._id)
    .populate('reviewer', 'name role donorProfile.organizationName ngoProfile.organizationName')
    .populate('reviewee', 'name role averageRating totalRatings');

  res.status(201).json({
    success: true,
    message: 'Review submitted successfully.',
    review: populated
  });
});

export const getUserReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ reviewee: req.params.userId })
    .populate('reviewer', 'name role donorProfile.organizationName ngoProfile.organizationName')
    .populate('donation', 'foodName createdAt')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    success: true,
    reviews
  });
});

export const getDonationReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ donation: req.params.donationId })
    .populate('reviewer', 'name role')
    .populate('reviewee', 'name role')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    reviews
  });
});
