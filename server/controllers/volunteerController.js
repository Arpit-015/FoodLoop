import Delivery from '../models/Delivery.js';
import User from '../models/User.js';
import {
  DELIVERY_STATUSES,
  ROLES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export const getVolunteerDashboard = asyncHandler(async (req, res) => {
  const volunteerId = req.user._id;

  const [openCount, activeDeliveries, completedDeliveries] = await Promise.all([
    Delivery.countDocuments({ status: DELIVERY_STATUSES.OPEN, volunteer: null }),
    Delivery.find({
      volunteer: volunteerId,
      status: {
        $in: [
          DELIVERY_STATUSES.ASSIGNED,
          DELIVERY_STATUSES.PICKED_UP,
          DELIVERY_STATUSES.IN_TRANSIT
        ]
      }
    })
      .populate('donation', 'foodName quantity unit consumeBefore pickupAddress')
      .populate('ngo', 'name ngoProfile address phone')
      .sort({ createdAt: -1 }),
    Delivery.find({
      volunteer: volunteerId,
      status: DELIVERY_STATUSES.DELIVERED
    })
      .select('estimatedDistanceKm deliveredAt')
      .lean()
  ]);

  const totalDistanceKm = Math.round(
    completedDeliveries.reduce((sum, d) => sum + (d.estimatedDistanceKm || 0), 0) * 10
  ) / 10;

  res.status(200).json({
    success: true,
    dashboard: {
      availabilityStatus: req.user.volunteerProfile?.availabilityStatus || 'available',
      vehicleType: req.user.volunteerProfile?.vehicleType || 'two_wheeler',
      openDeliveriesCount: openCount,
      activeDeliveriesCount: activeDeliveries.length,
      completedDeliveriesCount: completedDeliveries.length,
      totalDistanceKm,
      averageRating: req.user.averageRating || 0,
      activeDeliveries
    }
  });
});

export const updateVolunteerAvailability = asyncHandler(async (req, res) => {
  const { availabilityStatus } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { 'volunteerProfile.availabilityStatus': availabilityStatus } },
    { new: true }
  );

  res.status(200).json({
    success: true,
    message: `Volunteer availability set to ${availabilityStatus}.`,
    availabilityStatus: user.volunteerProfile.availabilityStatus,
    user: user.toJSON()
  });
});

export const getNearbyVolunteers = asyncHandler(async (req, res) => {
  const { lat, lng, radiusKm = 20 } = req.query;
  const filter = {
    role: ROLES.VOLUNTEER,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    isActive: true,
    'volunteerProfile.availabilityStatus': 'available'
  };

  if (lat !== undefined && lng !== undefined) {
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    const parsedRadius = Number(radiusKm) || 20;
    if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
      filter.location = {
        $geoWithin: {
          $centerSphere: [[parsedLng, parsedLat], parsedRadius / 6378.1]
        }
      };
    }
  }

  const volunteers = await User.find(filter)
    .select('name address.city volunteerProfile averageRating totalRatings location')
    .limit(20)
    .lean();

  res.status(200).json({
    success: true,
    volunteers
  });
});
