import Donation from '../models/Donation.js';
import DonationRequest from '../models/DonationRequest.js';
import Delivery from '../models/Delivery.js';
import User from '../models/User.js';
import {
  ACTIVE_DISCOVERABLE_STATUSES,
  DONATION_STATUSES,
  FOOD_SAFETY_DISCLAIMER,
  REQUEST_STATUSES,
  DELIVERY_STATUSES,
  ROLES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  VALID_DONATION_TRANSITIONS,
  isDonationExpired,
  isValidTransition
} from '../utils/statusTransitions.js';
import { expireOverdueDonations } from '../services/expirationService.js';
import {
  computeMatchScore,
  haversineDistanceKm
} from '../services/matchingService.js';
import { saveMultipleImages, deleteUploadedImage } from '../services/uploadService.js';
import { notifyMany } from '../services/notificationService.js';
import { emitToRole } from '../config/socket.js';

function parseCoordinatePair(locationInput) {
  const coords = locationInput?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  return [lng, lat];
}

export const createDonation = asyncHandler(async (req, res) => {
  const {
    foodName,
    description,
    category,
    foodType,
    quantity,
    unit,
    estimatedMeals,
    preparationTime,
    consumeBefore,
    allergens,
    storageCondition,
    packagingType,
    safetyDeclaration,
    pickupAddress,
    location
  } = req.body;

  const prepDate = new Date(preparationTime);
  const consumeDate = new Date(consumeBefore);
  const now = new Date();

  if (Number.isNaN(prepDate.getTime()) || Number.isNaN(consumeDate.getTime())) {
    throw new AppError(400, 'Invalid preparationTime or consumeBefore date.', 'INVALID_DATES');
  }
  if (consumeDate <= now) {
    throw new AppError(
      400,
      'Consume-before time must be in the future. Expired food cannot be listed.',
      'EXPIRED_DEADLINE'
    );
  }
  if (consumeDate <= prepDate) {
    throw new AppError(
      400,
      'Consume-before time must be after preparation time.',
      'INVALID_DEADLINE'
    );
  }

  const coords =
    parseCoordinatePair(location) || parseCoordinatePair(req.user.location);
  if (!coords) {
    throw new AppError(400, 'Valid pickup coordinates [longitude, latitude] are required.', 'INVALID_LOCATION');
  }

  const uploadedImages = await saveMultipleImages(req.files || [], 'donations');

  const donation = await Donation.create({
    donor: req.user._id,
    foodName: foodName.trim(),
    description: description ? description.trim() : '',
    category,
    foodType,
    quantity: Number(quantity),
    remainingQuantity: Number(quantity),
    unit,
    estimatedMeals: Number(estimatedMeals || quantity),
    preparationTime: prepDate,
    consumeBefore: consumeDate,
    allergens: Array.isArray(allergens) && allergens.length > 0 ? allergens : ['none'],
    storageCondition,
    packagingType: packagingType || 'Food-grade sealed containers',
    safetyDeclaration: {
      donorConfirmed: Boolean(safetyDeclaration?.donorConfirmed),
      confirmedAt: now,
      disclaimerText: FOOD_SAFETY_DISCLAIMER
    },
    images: uploadedImages,
    pickupAddress: {
      street: pickupAddress?.street || req.user.address?.street || 'Pickup Address',
      city: pickupAddress?.city || req.user.address?.city || 'Bengaluru',
      state: pickupAddress?.state || req.user.address?.state || '',
      postalCode: pickupAddress?.postalCode || req.user.address?.postalCode || '',
      instructions: pickupAddress?.instructions || ''
    },
    location: {
      type: 'Point',
      coordinates: coords
    },
    status: DONATION_STATUSES.AVAILABLE,
    statusHistory: [
      {
        status: DONATION_STATUSES.AVAILABLE,
        changedBy: req.user._id,
        changedAt: now,
        note: 'Donation created by verified donor.'
      }
    ]
  });

  const populated = await Donation.findById(donation._id).populate(
    'donor',
    'name role verificationStatus donorProfile address.city averageRating totalRatings'
  );

  emitToRole(ROLES.NGO, 'donation:created', {
    donationId: donation._id,
    foodName: donation.foodName,
    city: donation.pickupAddress.city
  });

  const verifiedNgos = await User.find({
    role: ROLES.NGO,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    isActive: true
  })
    .select('_id')
    .limit(25);

  await notifyMany(
    verifiedNgos.map((n) => n._id),
    () => ({
      type: 'donation_created',
      title: 'New surplus food available nearby',
      message: `${donation.foodName} (${donation.quantity} ${donation.unit}) listed in ${donation.pickupAddress.city}.`,
      relatedDonation: donation._id
    })
  );

  res.status(201).json({
    success: true,
    message: 'Food donation listed successfully.',
    safetyDisclaimer: FOOD_SAFETY_DISCLAIMER,
    donation: populated
  });
});

export const getFeaturedDonations = asyncHandler(async (_req, res) => {
  await expireOverdueDonations();

  const donations = await Donation.find({
    status: { $in: ACTIVE_DISCOVERABLE_STATUSES },
    remainingQuantity: { $gt: 0 },
    consumeBefore: { $gt: new Date() },
    isFlagged: false
  })
    .populate(
      'donor',
      'name verificationStatus donorProfile.organizationName donorProfile.donorType averageRating'
    )
    .sort({ createdAt: -1 })
    .limit(6)
    .lean();

  res.status(200).json({
    success: true,
    donations
  });
});

export const listDonations = asyncHandler(async (req, res) => {
  await expireOverdueDonations();

  const {
    q,
    category,
    foodType,
    status,
    storageCondition,
    city,
    minQuantity,
    excludeAllergen,
    lat,
    lng,
    radiusKm,
    sort = 'newest',
    includeExpired = 'false',
    page = 1,
    limit = 12
  } = req.query;

  const filter = { isFlagged: false };

  if (status) {
    filter.status = status;
  } else if (includeExpired !== 'true') {
    filter.status = { $in: ACTIVE_DISCOVERABLE_STATUSES };
    filter.remainingQuantity = { $gt: 0 };
    filter.consumeBefore = { $gt: new Date() };
  }

  if (category) filter.category = category;
  if (foodType) filter.foodType = foodType;
  if (storageCondition) filter.storageCondition = storageCondition;
  if (city) {
    filter['pickupAddress.city'] = new RegExp(city.trim(), 'i');
  }
  if (minQuantity) {
    filter.remainingQuantity = {
      ...(filter.remainingQuantity || {}),
      $gte: Number(minQuantity)
    };
  }
  if (excludeAllergen) {
    const excluded = excludeAllergen
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    if (excluded.length > 0) {
      filter.allergens = { $nin: excluded };
    }
  }
  if (q && q.trim()) {
    const regex = new RegExp(q.trim(), 'i');
    filter.$or = [
      { foodName: regex },
      { description: regex },
      { 'pickupAddress.city': regex },
      { 'pickupAddress.street': regex }
    ];
  }

  const parsedLat = lat !== undefined ? Number(lat) : null;
  const parsedLng = lng !== undefined ? Number(lng) : null;
  const parsedRadius = radiusKm !== undefined ? Number(radiusKm) : null;

  const hasSearchPoint =
    parsedLat !== null &&
    parsedLng !== null &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng);

  if (hasSearchPoint && parsedRadius && Number.isFinite(parsedRadius)) {
    filter.location = {
      $geoWithin: {
        $centerSphere: [[parsedLng, parsedLat], parsedRadius / 6378.1]
      }
    };
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));

  let donations = await Donation.find(filter)
    .populate(
      'donor',
      'name role verificationStatus donorProfile address.city averageRating totalRatings'
    )
    .lean();

  const refPoint = hasSearchPoint
    ? [parsedLng, parsedLat]
    : req.user?.location?.coordinates || null;

  const enriched = donations.map((item) => {
    const distanceKm = refPoint
      ? haversineDistanceKm(refPoint, item.location?.coordinates)
      : null;

    let matchScore = null;
    if (req.user?.role === ROLES.NGO) {
      matchScore = computeMatchScore(item, req.user);
    }

    return {
      ...item,
      distanceKm,
      matchScore
    };
  });

  enriched.sort((a, b) => {
    if (sort === 'deadline') {
      return new Date(a.consumeBefore) - new Date(b.consumeBefore);
    }
    if (sort === 'quantity') {
      return b.remainingQuantity - a.remainingQuantity;
    }
    if (sort === 'distance') {
      return (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999);
    }
    if (sort === 'matchScore') {
      return (b.matchScore?.totalScore ?? 0) - (a.matchScore?.totalScore ?? 0);
    }
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  const total = enriched.length;
  const start = (pageNum - 1) * limitNum;
  const paged = enriched.slice(start, start + limitNum);

  res.status(200).json({
    success: true,
    safetyDisclaimer: FOOD_SAFETY_DISCLAIMER,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum))
    },
    donations: paged
  });
});

export const getSmartMatchesForNgo = asyncHandler(async (req, res) => {
  await expireOverdueDonations();

  const candidates = await Donation.find({
    status: { $in: ACTIVE_DISCOVERABLE_STATUSES },
    remainingQuantity: { $gt: 0 },
    consumeBefore: { $gt: new Date() },
    isFlagged: false
  })
    .populate(
      'donor',
      'name role verificationStatus donorProfile address.city averageRating totalRatings'
    )
    .lean();

  const scored = candidates
    .map((donation) => {
      const matchScore = computeMatchScore(donation, req.user);
      return {
        ...donation,
        distanceKm: matchScore.distanceKm,
        matchScore
      };
    })
    .filter((item) => item.matchScore.eligible)
    .sort((a, b) => b.matchScore.totalScore - a.matchScore.totalScore);

  res.status(200).json({
    success: true,
    safetyDisclaimer: FOOD_SAFETY_DISCLAIMER,
    count: scored.length,
    matches: scored
  });
});

export const getMyDonations = asyncHandler(async (req, res) => {
  await expireOverdueDonations({ donor: req.user._id });

  const { status } = req.query;
  const filter = { donor: req.user._id };
  if (status) {
    filter.status = status;
  }

  const donations = await Donation.find(filter).sort({ createdAt: -1 }).lean();

  const donationIds = donations.map((d) => d._id);
  const requestCounts = await DonationRequest.aggregate([
    { $match: { donation: { $in: donationIds } } },
    {
      $group: {
        _id: { donation: '$donation', status: '$status' },
        count: { $sum: 1 }
      }
    }
  ]);

  const countsMap = {};
  for (const row of requestCounts) {
    const key = row._id.donation.toString();
    if (!countsMap[key]) countsMap[key] = {};
    countsMap[key][row._id.status] = row.count;
  }

  const enriched = donations.map((d) => ({
    ...d,
    requestSummary: countsMap[d._id.toString()] || {}
  }));

  res.status(200).json({
    success: true,
    donations: enriched
  });
});

export const getDonationById = asyncHandler(async (req, res) => {
  await expireOverdueDonations({ _id: req.params.id });

  const donation = await Donation.findById(req.params.id).populate(
    'donor',
    'name role verificationStatus donorProfile address averageRating totalRatings'
  );

  if (!donation) {
    throw new AppError(404, 'Donation listing not found.', 'NOT_FOUND');
  }

  const data = donation.toObject();
  if (req.user?.role === ROLES.NGO) {
    data.matchScore = computeMatchScore(data, req.user);
    data.myRequest = await DonationRequest.findOne({
      donation: donation._id,
      ngo: req.user._id
    }).sort({ createdAt: -1 });
  }

  if (
    req.user &&
    (req.user.role === ROLES.ADMIN ||
      donation.donor._id.toString() === req.user._id.toString())
  ) {
    data.requests = await DonationRequest.find({ donation: donation._id })
      .populate('ngo', 'name email phone ngoProfile verificationStatus averageRating')
      .sort({ createdAt: -1 });
  }

  res.status(200).json({
    success: true,
    safetyDisclaimer: FOOD_SAFETY_DISCLAIMER,
    donation: data
  });
});

export const updateDonation = asyncHandler(async (req, res) => {
  await expireOverdueDonations({ _id: req.params.id });

  const donation = await Donation.findById(req.params.id);
  if (!donation) {
    throw new AppError(404, 'Donation listing not found.', 'NOT_FOUND');
  }

  if (donation.donor.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'You can only edit your own donation listings.', 'FORBIDDEN');
  }

  if (
    ![DONATION_STATUSES.AVAILABLE, DONATION_STATUSES.REQUESTED].includes(donation.status) ||
    donation.remainingQuantity < donation.quantity
  ) {
    throw new AppError(
      400,
      'This donation already has approved reservations or completed workflow steps and cannot be edited.',
      'EDIT_NOT_ALLOWED'
    );
  }

  const editableFields = [
    'foodName',
    'description',
    'category',
    'foodType',
    'unit',
    'estimatedMeals',
    'allergens',
    'storageCondition',
    'packagingType'
  ];

  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      donation[field] = req.body[field];
    }
  }

  if (req.body.quantity !== undefined) {
    const newQty = Number(req.body.quantity);
    if (!Number.isFinite(newQty) || newQty < 1) {
      throw new AppError(400, 'Quantity must be at least 1.', 'INVALID_QUANTITY');
    }
    donation.quantity = newQty;
    donation.remainingQuantity = newQty;
  }

  if (req.body.preparationTime !== undefined) {
    donation.preparationTime = new Date(req.body.preparationTime);
  }
  if (req.body.consumeBefore !== undefined) {
    const newConsumeBefore = new Date(req.body.consumeBefore);
    if (newConsumeBefore <= new Date()) {
      throw new AppError(400, 'Consume-before time must be in the future.', 'EXPIRED_DEADLINE');
    }
    donation.consumeBefore = newConsumeBefore;
  }

  if (req.body.pickupAddress && typeof req.body.pickupAddress === 'object') {
    donation.pickupAddress = {
      ...donation.pickupAddress.toObject(),
      ...req.body.pickupAddress
    };
  }

  const coords = parseCoordinatePair(req.body.location);
  if (coords) {
    donation.location = { type: 'Point', coordinates: coords };
  }

  if (req.files && req.files.length > 0) {
    const newImages = await saveMultipleImages(req.files, 'donations');
    donation.images.push(...newImages);
  }

  await donation.save();

  res.status(200).json({
    success: true,
    message: 'Donation updated successfully.',
    donation
  });
});

export const cancelDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) {
    throw new AppError(404, 'Donation listing not found.', 'NOT_FOUND');
  }

  const isOwner = donation.donor.toString() === req.user._id.toString();
  const isAdmin = req.user.role === ROLES.ADMIN;
  if (!isOwner && !isAdmin) {
    throw new AppError(403, 'Not authorized to cancel this donation.', 'FORBIDDEN');
  }

  if (isDonationExpired(donation)) {
    donation.status = DONATION_STATUSES.EXPIRED;
    await donation.save();
    throw new AppError(400, 'Expired donations cannot be cancelled.', 'ALREADY_EXPIRED');
  }

  if (!isValidTransition(VALID_DONATION_TRANSITIONS, donation.status, DONATION_STATUSES.CANCELLED)) {
    throw new AppError(
      400,
      `Cannot cancel donation while in "${donation.status}" status.`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const reason = (req.body.reason || 'Cancelled by donor').trim();
  donation.status = DONATION_STATUSES.CANCELLED;
  donation.cancellationReason = reason;
  donation.statusHistory.push({
    status: DONATION_STATUSES.CANCELLED,
    changedBy: req.user._id,
    changedAt: new Date(),
    note: reason
  });
  await donation.save();

  const activeRequests = await DonationRequest.find({
    donation: donation._id,
    status: { $in: [REQUEST_STATUSES.PENDING, REQUEST_STATUSES.APPROVED] }
  });

  if (activeRequests.length > 0) {
    await DonationRequest.updateMany(
      {
        donation: donation._id,
        status: { $in: [REQUEST_STATUSES.PENDING, REQUEST_STATUSES.APPROVED] }
      },
      {
        $set: {
          status: REQUEST_STATUSES.CANCELLED,
          donorResponseNote: `Donation cancelled: ${reason}`
        }
      }
    );

    await notifyMany(
      activeRequests.map((r) => r.ngo),
      () => ({
        type: 'system',
        title: 'Donation listing cancelled',
        message: `The listing "${donation.foodName}" was cancelled (${reason}).`,
        relatedDonation: donation._id
      })
    );
  }

  const activeDeliveries = await Delivery.find({
    donation: donation._id,
    status: { $in: [DELIVERY_STATUSES.OPEN, DELIVERY_STATUSES.ASSIGNED] }
  });

  if (activeDeliveries.length > 0) {
    await Delivery.updateMany(
      {
        donation: donation._id,
        status: { $in: [DELIVERY_STATUSES.OPEN, DELIVERY_STATUSES.ASSIGNED] }
      },
      {
        $set: { status: DELIVERY_STATUSES.CANCELLED },
        $push: {
          timeline: {
            status: DELIVERY_STATUSES.CANCELLED,
            timestamp: new Date(),
            updatedBy: req.user._id,
            note: `Donation cancelled: ${reason}`
          }
        }
      }
    );

    const assignedVolunteers = activeDeliveries
      .map((d) => d.volunteer)
      .filter(Boolean);

    await notifyMany(assignedVolunteers, () => ({
      type: 'system',
      title: 'Delivery assignment cancelled',
      message: `Pickup for "${donation.foodName}" was cancelled (${reason}).`,
      relatedDonation: donation._id
    }));
  }

  res.status(200).json({
    success: true,
    message: 'Donation cancelled successfully.',
    donation
  });
});

export const deleteDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) {
    throw new AppError(404, 'Donation listing not found.', 'NOT_FOUND');
  }

  const isOwner = donation.donor.toString() === req.user._id.toString();
  const isAdmin = req.user.role === ROLES.ADMIN;
  if (!isOwner && !isAdmin) {
    throw new AppError(403, 'Not authorized to delete this donation.', 'FORBIDDEN');
  }

  const existingBookings = await DonationRequest.countDocuments({
    donation: donation._id,
    status: { $in: [REQUEST_STATUSES.APPROVED, REQUEST_STATUSES.FULFILLED] }
  });

  if (existingBookings > 0) {
    throw new AppError(
      400,
      'Donations with approved or fulfilled requests cannot be deleted. Cancel it instead to preserve audit records.',
      'DELETE_NOT_ALLOWED'
    );
  }

  await DonationRequest.deleteMany({ donation: donation._id });
  await Promise.all((donation.images || []).map((img) => deleteUploadedImage(img)));
  await donation.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Donation deleted successfully.'
  });
});
