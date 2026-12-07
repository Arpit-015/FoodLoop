import Donation from '../models/Donation.js';
import DonationRequest from '../models/DonationRequest.js';
import Delivery from '../models/Delivery.js';
import User from '../models/User.js';
import Report from '../models/Report.js';
import {
  ACTIVE_DISCOVERABLE_STATUSES,
  DELIVERY_STATUSES,
  DONATION_STATUSES,
  REQUEST_STATUSES,
  ROLES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { expireOverdueDonations } from '../services/expirationService.js';

export const getPublicImpactAnalytics = asyncHandler(async (_req, res) => {
  await expireOverdueDonations();

  const [
    totalDonations,
    activeDonations,
    deliveredDonationsCount,
    completedDeliveriesCount,
    mealsAgg,
    activeDonors,
    verifiedNgos,
    activeVolunteers
  ] = await Promise.all([
    Donation.countDocuments({ isFlagged: false }),
    Donation.countDocuments({
      status: { $in: ACTIVE_DISCOVERABLE_STATUSES },
      remainingQuantity: { $gt: 0 },
      consumeBefore: { $gt: new Date() },
      isFlagged: false
    }),
    Donation.countDocuments({ status: DONATION_STATUSES.DELIVERED }),
    Delivery.countDocuments({ status: DELIVERY_STATUSES.DELIVERED }),
    Donation.aggregate([
      { $match: { status: DONATION_STATUSES.DELIVERED } },
      { $group: { _id: null, meals: { $sum: '$estimatedMeals' } } }
    ]),
    User.countDocuments({
      role: ROLES.DONOR,
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      isActive: true
    }),
    User.countDocuments({
      role: ROLES.NGO,
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      isActive: true
    }),
    User.countDocuments({
      role: ROLES.VOLUNTEER,
      isActive: true
    })
  ]);

  res.status(200).json({
    success: true,
    stats: {
      totalDonations,
      activeDonations,
      successfulDeliveries: Math.max(completedDeliveriesCount, deliveredDonationsCount),
      estimatedMealsRedistributed: mealsAgg[0]?.meals || 0,
      activeDonors,
      verifiedNgos,
      activeVolunteers
    }
  });
});

export const getRoleAnalyticsOverview = asyncHandler(async (req, res) => {
  await expireOverdueDonations();

  const role = req.user.role;
  const userId = req.user._id;
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  let donationMatch = {};
  let requestMatch = {};
  let deliveryMatch = {};

  if (role === ROLES.DONOR) {
    donationMatch = { donor: userId };
    requestMatch = { donor: userId };
    deliveryMatch = { donor: userId };
  } else if (role === ROLES.NGO) {
    requestMatch = { ngo: userId };
    deliveryMatch = { ngo: userId };
  } else if (role === ROLES.VOLUNTEER) {
    deliveryMatch = { volunteer: userId };
  }

  const [
    totalDonations,
    deliveredDonations,
    pendingRequests,
    approvedRequests,
    fulfilledRequests,
    successfulDeliveries,
    mealsFromDeliveredDonations,
    categoryBreakdown,
    statusBreakdown,
    dailyTrend,
    activeDonors,
    verifiedNgos,
    activeVolunteers,
    pendingVerifications,
    openReports
  ] = await Promise.all([
    Donation.countDocuments(donationMatch),
    Donation.countDocuments({ ...donationMatch, status: DONATION_STATUSES.DELIVERED }),
    DonationRequest.countDocuments({ ...requestMatch, status: REQUEST_STATUSES.PENDING }),
    DonationRequest.countDocuments({ ...requestMatch, status: REQUEST_STATUSES.APPROVED }),
    DonationRequest.countDocuments({ ...requestMatch, status: REQUEST_STATUSES.FULFILLED }),
    Delivery.countDocuments({ ...deliveryMatch, status: DELIVERY_STATUSES.DELIVERED }),
    Donation.aggregate([
      { $match: { ...donationMatch, status: DONATION_STATUSES.DELIVERED } },
      { $group: { _id: null, totalMeals: { $sum: '$estimatedMeals' } } }
    ]),
    Donation.aggregate([
      { $match: donationMatch },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalMeals: { $sum: '$estimatedMeals' }
        }
      },
      { $sort: { count: -1 } }
    ]),
    Donation.aggregate([
      { $match: donationMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]),
    Donation.aggregate([
      { $match: { ...donationMatch, createdAt: { $gte: fourteenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          donations: { $sum: 1 },
          meals: { $sum: '$estimatedMeals' }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    User.countDocuments({
      role: ROLES.DONOR,
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      isActive: true
    }),
    User.countDocuments({
      role: ROLES.NGO,
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      isActive: true
    }),
    User.countDocuments({ role: ROLES.VOLUNTEER, isActive: true }),
    User.countDocuments({
      role: { $in: [ROLES.DONOR, ROLES.NGO] },
      verificationStatus: VERIFICATION_STATUSES.PENDING
    }),
    Report.countDocuments({ status: { $in: ['open', 'under_review'] } })
  ]);

  let ngoMealsReceived = 0;
  if (role === ROLES.NGO) {
    const ngoReqMeals = await DonationRequest.aggregate([
      { $match: { ngo: userId, status: REQUEST_STATUSES.FULFILLED } },
      {
        $lookup: {
          from: 'donations',
          localField: 'donation',
          foreignField: '_id',
          as: 'donationDoc'
        }
      },
      { $unwind: '$donationDoc' },
      {
        $group: {
          _id: null,
          meals: {
            $sum: {
              $cond: [
                { $gt: ['$donationDoc.quantity', 0] },
                {
                  $round: [
                    {
                      $multiply: [
                        { $divide: ['$approvedQuantity', '$donationDoc.quantity'] },
                        '$donationDoc.estimatedMeals'
                      ]
                    },
                    0
                  ]
                },
                '$approvedQuantity'
              ]
            }
          }
        }
      }
    ]);
    ngoMealsReceived = ngoReqMeals[0]?.meals || 0;
  }

  res.status(200).json({
    success: true,
    analytics: {
      role,
      summary: {
        totalDonations,
        deliveredDonations,
        successfulDeliveries: Math.max(successfulDeliveries, fulfilledRequests),
        estimatedMealsRedistributed:
          role === ROLES.NGO
            ? ngoMealsReceived
            : mealsFromDeliveredDonations[0]?.totalMeals || 0,
        pendingRequests,
        approvedRequests,
        fulfilledRequests,
        activeDonors,
        verifiedNgos,
        activeVolunteers,
        pendingVerifications: role === ROLES.ADMIN ? pendingVerifications : undefined,
        openReports: role === ROLES.ADMIN ? openReports : undefined
      },
      categoryBreakdown: categoryBreakdown.map((c) => ({
        category: c._id,
        count: c.count,
        totalMeals: c.totalMeals
      })),
      statusBreakdown: statusBreakdown.map((s) => ({
        status: s._id,
        count: s.count
      })),
      dailyTrend: dailyTrend.map((d) => ({
        date: d._id,
        donations: d.donations,
        meals: d.meals
      }))
    }
  });
});
