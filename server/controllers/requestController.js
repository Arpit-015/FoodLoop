import Donation from '../models/Donation.js';
import DonationRequest from '../models/DonationRequest.js';
import Delivery from '../models/Delivery.js';
import User from '../models/User.js';
import {
  ACTIVE_DISCOVERABLE_STATUSES,
  DELIVERY_STATUSES,
  DONATION_STATUSES,
  REQUEST_STATUSES,
  ROLES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { expireOverdueDonations } from '../services/expirationService.js';
import {
  computeMatchScore,
  haversineDistanceKm
} from '../services/matchingService.js';
import { createNotification, notifyMany } from '../services/notificationService.js';
import { emitToRole, emitToUser } from '../config/socket.js';

function formatAddress(addr = {}) {
  return [addr.street, addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ');
}

export const createDonationRequest = asyncHandler(async (req, res) => {
  const {
    donationId,
    requestedQuantity,
    purposeNote = '',
    beneficiaryCount = 1,
    needsVolunteerDelivery = true
  } = req.body;

  await expireOverdueDonations({ _id: donationId });

  const donation = await Donation.findById(donationId).populate(
    'donor',
    'name verificationStatus donorProfile'
  );

  if (!donation) {
    throw new AppError(404, 'Donation listing not found.', 'NOT_FOUND');
  }

  if (donation.status === DONATION_STATUSES.EXPIRED || new Date(donation.consumeBefore) <= new Date()) {
    throw new AppError(400, 'This donation has expired and can no longer be requested.', 'DONATION_EXPIRED');
  }

  if (donation.isFlagged) {
    throw new AppError(400, 'This listing is temporarily held for safety review.', 'DONATION_FLAGGED');
  }

  if (!ACTIVE_DISCOVERABLE_STATUSES.includes(donation.status)) {
    throw new AppError(
      400,
      `Donation is currently "${donation.status}" and is not accepting new requests.`,
      'DONATION_UNAVAILABLE'
    );
  }

  const qty = Number(requestedQuantity);
  if (!Number.isFinite(qty) || qty < 1 || qty > donation.remainingQuantity) {
    throw new AppError(
      400,
      `Requested quantity (${qty}) exceeds available remaining quantity (${donation.remainingQuantity} ${donation.unit}).`,
      'QUANTITY_EXCEEDED'
    );
  }

  const existingActive = await DonationRequest.findOne({
    donation: donation._id,
    ngo: req.user._id,
    status: { $in: [REQUEST_STATUSES.PENDING, REQUEST_STATUSES.APPROVED] }
  });

  if (existingActive) {
    throw new AppError(
      409,
      'Your organization already has an active request for this donation.',
      'DUPLICATE_REQUEST'
    );
  }

  const matchScore = computeMatchScore(donation.toObject(), req.user);

  const requestDoc = await DonationRequest.create({
    donation: donation._id,
    ngo: req.user._id,
    donor: donation.donor._id,
    requestedQuantity: qty,
    purposeNote: purposeNote.trim(),
    beneficiaryCount: Number(beneficiaryCount) || 1,
    needsVolunteerDelivery: Boolean(needsVolunteerDelivery),
    matchScoreSnapshot: {
      totalScore: matchScore.totalScore,
      distanceScore: matchScore.distanceScore,
      quantityScore: matchScore.quantityScore,
      deadlineScore: matchScore.deadlineScore,
      preferenceScore: matchScore.preferenceScore,
      distanceKm: matchScore.distanceKm,
      explanation: matchScore.explanation
    }
  });

  if (donation.status === DONATION_STATUSES.AVAILABLE) {
    await Donation.updateOne(
      { _id: donation._id, status: DONATION_STATUSES.AVAILABLE },
      {
        $set: { status: DONATION_STATUSES.REQUESTED },
        $push: {
          statusHistory: {
            status: DONATION_STATUSES.REQUESTED,
            changedBy: req.user._id,
            changedAt: new Date(),
            note: `Requested ${qty} ${donation.unit} by ${req.user.ngoProfile?.organizationName || req.user.name}.`
          }
        }
      }
    );
  }

  await createNotification({
    recipient: donation.donor._id,
    type: 'request_received',
    title: 'New food claim request received',
    message: `${req.user.ngoProfile?.organizationName || req.user.name} requested ${qty} ${donation.unit} of "${donation.foodName}".`,
    relatedDonation: donation._id,
    relatedRequest: requestDoc._id
  });

  emitToUser(donation.donor._id, 'request:created', {
    requestId: requestDoc._id,
    donationId: donation._id
  });

  res.status(201).json({
    success: true,
    message: 'Donation request submitted successfully.',
    request: requestDoc
  });
});

export const getMyRequests = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = { ngo: req.user._id };
  if (status) filter.status = status;

  const requests = await DonationRequest.find(filter)
    .populate(
      'donation',
      'foodName category foodType quantity remainingQuantity unit consumeBefore status pickupAddress images location storageCondition'
    )
    .populate('donor', 'name phone donorProfile address.city averageRating')
    .sort({ createdAt: -1 })
    .lean();

  const requestIds = requests.map((r) => r._id);
  const deliveries = await Delivery.find({ request: { $in: requestIds } })
    .populate('volunteer', 'name phone volunteerProfile')
    .lean();

  const deliveryMap = new Map(deliveries.map((d) => [d.request.toString(), d]));
  const enriched = requests.map((r) => ({
    ...r,
    delivery: deliveryMap.get(r._id.toString()) || null
  }));

  res.status(200).json({
    success: true,
    requests: enriched
  });
});

export const getIncomingRequests = asyncHandler(async (req, res) => {
  const { status, donationId } = req.query;
  const filter = { donor: req.user._id };
  if (status) filter.status = status;
  if (donationId) filter.donation = donationId;

  const requests = await DonationRequest.find(filter)
    .populate(
      'donation',
      'foodName category foodType quantity remainingQuantity unit consumeBefore status'
    )
    .populate(
      'ngo',
      'name email phone verificationStatus ngoProfile address location averageRating totalRatings'
    )
    .sort({ createdAt: -1 })
    .lean();

  const requestIds = requests.map((r) => r._id);
  const deliveries = await Delivery.find({ request: { $in: requestIds } })
    .populate('volunteer', 'name phone volunteerProfile')
    .lean();

  const deliveryMap = new Map(deliveries.map((d) => [d.request.toString(), d]));
  const enriched = requests.map((r) => ({
    ...r,
    delivery: deliveryMap.get(r._id.toString()) || null
  }));

  res.status(200).json({
    success: true,
    requests: enriched
  });
});

export const respondToRequest = asyncHandler(async (req, res) => {
  const { action, approvedQuantity, donorResponseNote = '' } = req.body;
  const requestDoc = await DonationRequest.findById(req.params.id);

  if (!requestDoc) {
    throw new AppError(404, 'Donation request not found.', 'NOT_FOUND');
  }

  if (requestDoc.donor.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'You can only respond to requests on your own donations.', 'FORBIDDEN');
  }

  if (requestDoc.status !== REQUEST_STATUSES.PENDING) {
    throw new AppError(
      400,
      `Request is already "${requestDoc.status}" and cannot be modified.`,
      'REQUEST_ALREADY_HANDLED'
    );
  }

  await expireOverdueDonations({ _id: requestDoc.donation });
  const donation = await Donation.findById(requestDoc.donation);

  if (!donation) {
    throw new AppError(404, 'Associated donation not found.', 'NOT_FOUND');
  }

  if (action === 'reject') {
    const rejected = await DonationRequest.findOneAndUpdate(
      { _id: requestDoc._id, status: REQUEST_STATUSES.PENDING },
      {
        $set: {
          status: REQUEST_STATUSES.REJECTED,
          donorResponseNote: donorResponseNote.trim(),
          respondedAt: new Date()
        }
      },
      { new: true }
    );

    if (!rejected) {
      throw new AppError(409, 'Request was concurrently modified.', 'CONFLICT');
    }

    const otherPendingCount = await DonationRequest.countDocuments({
      donation: donation._id,
      status: REQUEST_STATUSES.PENDING
    });

    if (
      otherPendingCount === 0 &&
      donation.remainingQuantity === donation.quantity &&
      donation.status === DONATION_STATUSES.REQUESTED
    ) {
      donation.status = DONATION_STATUSES.AVAILABLE;
      donation.statusHistory.push({
        status: DONATION_STATUSES.AVAILABLE,
        changedBy: req.user._id,
        changedAt: new Date(),
        note: 'Reverted to available after request rejection.'
      });
      await donation.save();
    }

    await createNotification({
      recipient: requestDoc.ngo,
      type: 'request_rejected',
      title: 'Food request declined',
      message: `Your request for "${donation.foodName}" was declined.${donorResponseNote ? ` Note: ${donorResponseNote}` : ''}`,
      relatedDonation: donation._id,
      relatedRequest: rejected._id
    });

    return res.status(200).json({
      success: true,
      message: 'Request rejected.',
      request: rejected
    });
  }

  // action === 'approve'
  const qtyToApprove =
    approvedQuantity !== undefined ? Number(approvedQuantity) : requestDoc.requestedQuantity;

  if (
    !Number.isFinite(qtyToApprove) ||
    qtyToApprove < 1 ||
    qtyToApprove > requestDoc.requestedQuantity
  ) {
    throw new AppError(
      400,
      `Approved quantity must be between 1 and requested quantity (${requestDoc.requestedQuantity}).`,
      'INVALID_APPROVED_QUANTITY'
    );
  }

  if (new Date(donation.consumeBefore) <= new Date()) {
    throw new AppError(400, 'Cannot approve request for an expired donation.', 'DONATION_EXPIRED');
  }

  const now = new Date();

  // Atomic conditional reservation prevents over-claiming across concurrent approvals
  const updatedDonation = await Donation.findOneAndUpdate(
    {
      _id: donation._id,
      status: { $in: ACTIVE_DISCOVERABLE_STATUSES },
      remainingQuantity: { $gte: qtyToApprove },
      consumeBefore: { $gt: now }
    },
    {
      $inc: { remainingQuantity: -qtyToApprove }
    },
    { new: true }
  );

  if (!updatedDonation) {
    throw new AppError(
      409,
      'Unable to approve: insufficient remaining quantity, donation expired, or donation is no longer available.',
      'INSUFFICIENT_QUANTITY'
    );
  }

  const approvedRequest = await DonationRequest.findOneAndUpdate(
    { _id: requestDoc._id, status: REQUEST_STATUSES.PENDING },
    {
      $set: {
        status: REQUEST_STATUSES.APPROVED,
        approvedQuantity: qtyToApprove,
        donorResponseNote: donorResponseNote.trim(),
        respondedAt: now
      }
    },
    { new: true }
  );

  if (!approvedRequest) {
    // Roll back atomic quantity reservation if request state raced
    await Donation.updateOne(
      { _id: donation._id },
      { $inc: { remainingQuantity: qtyToApprove } }
    );
    throw new AppError(409, 'Request was concurrently modified.', 'CONFLICT');
  }

  const nextDonationStatus =
    updatedDonation.remainingQuantity === 0
      ? DONATION_STATUSES.ACCEPTED
      : DONATION_STATUSES.RESERVED;

  await Donation.updateOne(
    { _id: donation._id },
    {
      $set: { status: nextDonationStatus },
      $push: {
        statusHistory: {
          status: nextDonationStatus,
          changedBy: req.user._id,
          changedAt: now,
          note: `Approved ${qtyToApprove} ${donation.unit} (${updatedDonation.remainingQuantity} remaining).`
        }
      }
    }
  );

  // If fully claimed, auto-decline remaining pending requests safely
  if (updatedDonation.remainingQuantity === 0) {
    const remainingPending = await DonationRequest.find({
      donation: donation._id,
      status: REQUEST_STATUSES.PENDING
    });

    if (remainingPending.length > 0) {
      await DonationRequest.updateMany(
        { donation: donation._id, status: REQUEST_STATUSES.PENDING },
        {
          $set: {
            status: REQUEST_STATUSES.REJECTED,
            donorResponseNote: 'All remaining quantity was allocated to another request.',
            respondedAt: now
          }
        }
      );

      await notifyMany(
        remainingPending.map((r) => r.ngo),
        () => ({
          type: 'request_rejected',
          title: 'Donation fully allocated',
          message: `"${donation.foodName}" has been fully allocated to another organization.`,
          relatedDonation: donation._id
        })
      );
    }
  }

  let delivery = null;
  if (approvedRequest.needsVolunteerDelivery) {
    const ngoUser = await User.findById(approvedRequest.ngo).select('address location name ngoProfile');
    const pickupCoords = updatedDonation.location;
    const dropoffCoords = ngoUser?.location || updatedDonation.location;
    const estimatedDistanceKm =
      haversineDistanceKm(pickupCoords?.coordinates, dropoffCoords?.coordinates) || 0;

    delivery = await Delivery.create({
      donation: updatedDonation._id,
      request: approvedRequest._id,
      donor: updatedDonation.donor,
      ngo: approvedRequest.ngo,
      status: DELIVERY_STATUSES.OPEN,
      pickupLocation: pickupCoords,
      dropoffLocation: dropoffCoords,
      pickupAddressText: formatAddress(updatedDonation.pickupAddress),
      dropoffAddressText: formatAddress(ngoUser?.address),
      estimatedDistanceKm,
      timeline: [
        {
          status: DELIVERY_STATUSES.OPEN,
          timestamp: now,
          updatedBy: req.user._id,
          note: 'Delivery task opened after donor approval.'
        }
      ]
    });

    const volunteers = await User.find({
      role: ROLES.VOLUNTEER,
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      isActive: true,
      'volunteerProfile.availabilityStatus': 'available'
    })
      .select('_id')
      .limit(25);

    await notifyMany(
      volunteers.map((v) => v._id),
      () => ({
        type: 'delivery_available',
        title: 'New volunteer delivery available',
        message: `Pickup "${updatedDonation.foodName}" (${qtyToApprove} ${updatedDonation.unit}) in ${updatedDonation.pickupAddress.city}.`,
        relatedDonation: updatedDonation._id,
        relatedDelivery: delivery._id
      })
    );

    emitToRole(ROLES.VOLUNTEER, 'delivery:available', {
      deliveryId: delivery._id,
      donationId: updatedDonation._id
    });
  }

  await createNotification({
    recipient: approvedRequest.ngo,
    type: 'request_approved',
    title: 'Food request approved!',
    message: `Your request for ${qtyToApprove} ${updatedDonation.unit} of "${updatedDonation.foodName}" was approved.`,
    relatedDonation: updatedDonation._id,
    relatedRequest: approvedRequest._id,
    relatedDelivery: delivery?._id || null
  });

  emitToUser(approvedRequest.ngo, 'request:updated', {
    requestId: approvedRequest._id,
    status: REQUEST_STATUSES.APPROVED
  });

  res.status(200).json({
    success: true,
    message: 'Request approved successfully.',
    request: approvedRequest,
    delivery,
    remainingQuantity: updatedDonation.remainingQuantity
  });
});

export const cancelMyRequest = asyncHandler(async (req, res) => {
  const requestDoc = await DonationRequest.findById(req.params.id);
  if (!requestDoc) {
    throw new AppError(404, 'Donation request not found.', 'NOT_FOUND');
  }

  if (requestDoc.ngo.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'You can only cancel your own requests.', 'FORBIDDEN');
  }

  if (requestDoc.status !== REQUEST_STATUSES.PENDING) {
    throw new AppError(
      400,
      'Only pending requests can be cancelled.',
      'CANCEL_NOT_ALLOWED'
    );
  }

  requestDoc.status = REQUEST_STATUSES.CANCELLED;
  await requestDoc.save();

  const donation = await Donation.findById(requestDoc.donation);
  if (donation && donation.status === DONATION_STATUSES.REQUESTED) {
    const otherPending = await DonationRequest.countDocuments({
      donation: donation._id,
      status: REQUEST_STATUSES.PENDING
    });
    if (otherPending === 0 && donation.remainingQuantity === donation.quantity) {
      donation.status = DONATION_STATUSES.AVAILABLE;
      donation.statusHistory.push({
        status: DONATION_STATUSES.AVAILABLE,
        changedBy: req.user._id,
        changedAt: new Date(),
        note: 'Reverted to available after NGO cancelled pending request.'
      });
      await donation.save();
    }
  }

  res.status(200).json({
    success: true,
    message: 'Request cancelled.',
    request: requestDoc
  });
});

export const confirmNgoReceipt = asyncHandler(async (req, res) => {
  const requestDoc = await DonationRequest.findById(req.params.id);
  if (!requestDoc) {
    throw new AppError(404, 'Donation request not found.', 'NOT_FOUND');
  }

  if (requestDoc.ngo.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'Only the requesting NGO can confirm receipt.', 'FORBIDDEN');
  }

  if (![REQUEST_STATUSES.APPROVED, REQUEST_STATUSES.FULFILLED].includes(requestDoc.status)) {
    throw new AppError(
      400,
      'Receipt can only be confirmed for approved requests.',
      'INVALID_STATE'
    );
  }

  const now = new Date();
  requestDoc.receiptConfirmedByNgo = true;
  requestDoc.receiptConfirmedAt = now;
  requestDoc.receiptSafetyFeedback = (req.body.receiptSafetyFeedback || '').trim();
  requestDoc.status = REQUEST_STATUSES.FULFILLED;
  await requestDoc.save();

  const delivery = await Delivery.findOne({ request: requestDoc._id });
  if (delivery) {
    delivery.ngoDeliveryConfirmed = true;
    delivery.ngoDeliveryConfirmedAt = now;
    if (delivery.status !== DELIVERY_STATUSES.DELIVERED && !requestDoc.needsVolunteerDelivery) {
      delivery.status = DELIVERY_STATUSES.DELIVERED;
      delivery.deliveredAt = now;
    }
    delivery.timeline.push({
      status: delivery.status,
      timestamp: now,
      updatedBy: req.user._id,
      note: 'NGO confirmed receipt and inspected condition at handoff.'
    });
    await delivery.save();
  }

  const donation = await Donation.findById(requestDoc.donation);
  if (donation && donation.remainingQuantity === 0) {
    const unfulfilledApproved = await DonationRequest.countDocuments({
      donation: donation._id,
      status: REQUEST_STATUSES.APPROVED
    });
    if (unfulfilledApproved === 0 && donation.status !== DONATION_STATUSES.DELIVERED) {
      donation.status = DONATION_STATUSES.DELIVERED;
      donation.statusHistory.push({
        status: DONATION_STATUSES.DELIVERED,
        changedBy: req.user._id,
        changedAt: now,
        note: 'All approved quantities confirmed received by NGO.'
      });
      await donation.save();
    }
  }

  await createNotification({
    recipient: requestDoc.donor,
    type: 'delivery_delivered',
    title: 'NGO confirmed food receipt',
    message: `${req.user.ngoProfile?.organizationName || req.user.name} confirmed receipt of ${requestDoc.approvedQuantity} units.`,
    relatedDonation: requestDoc.donation,
    relatedRequest: requestDoc._id,
    relatedDelivery: delivery?._id || null
  });

  res.status(200).json({
    success: true,
    message: 'Receipt confirmed successfully. Thank you for verifying food condition at handoff.',
    request: requestDoc
  });
});
