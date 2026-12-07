import Delivery from '../models/Delivery.js';
import Donation from '../models/Donation.js';
import User from '../models/User.js';
import {
  DELIVERY_STATUSES,
  DONATION_STATUSES,
  ROLES
} from '../constants/domain.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  VALID_DELIVERY_TRANSITIONS,
  isValidTransition
} from '../utils/statusTransitions.js';
import { haversineDistanceKm } from '../services/matchingService.js';
import { saveUploadedImage } from '../services/uploadService.js';
import { createNotification, notifyMany } from '../services/notificationService.js';
import { emitToUser } from '../config/socket.js';

export const getAvailableDeliveries = asyncHandler(async (req, res) => {
  const deliveries = await Delivery.find({
    status: DELIVERY_STATUSES.OPEN,
    volunteer: null
  })
    .populate(
      'donation',
      'foodName category foodType quantity unit consumeBefore status pickupAddress storageCondition'
    )
    .populate('donor', 'name phone donorProfile address.city')
    .populate('ngo', 'name phone ngoProfile address')
    .sort({ createdAt: -1 })
    .lean();

  const volunteerCoords = req.user.location?.coordinates;
  const now = new Date();

  const active = deliveries
    .filter(
      (d) =>
        d.donation &&
        d.donation.status !== DONATION_STATUSES.EXPIRED &&
        d.donation.status !== DONATION_STATUSES.CANCELLED &&
        new Date(d.donation.consumeBefore) > now
    )
    .map((d) => ({
      ...d,
      distanceToPickupKm: haversineDistanceKm(
        volunteerCoords,
        d.pickupLocation?.coordinates
      )
    }))
    .sort(
      (a, b) =>
        (a.distanceToPickupKm ?? 99999) - (b.distanceToPickupKm ?? 99999)
    );

  res.status(200).json({
    success: true,
    deliveries: active
  });
});

export const getMyDeliveries = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};

  if (req.user.role === ROLES.VOLUNTEER) {
    filter.volunteer = req.user._id;
  } else if (req.user.role === ROLES.DONOR) {
    filter.donor = req.user._id;
  } else if (req.user.role === ROLES.NGO) {
    filter.ngo = req.user._id;
  }

  if (status) {
    filter.status = status;
  }

  const deliveries = await Delivery.find(filter)
    .populate('donation', 'foodName category foodType quantity unit consumeBefore status images')
    .populate('request', 'requestedQuantity approvedQuantity status receiptConfirmedByNgo')
    .populate('donor', 'name phone donorProfile address')
    .populate('ngo', 'name phone ngoProfile address')
    .populate('volunteer', 'name phone volunteerProfile averageRating')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    deliveries
  });
});

export const getDeliveryById = asyncHandler(async (req, res) => {
  const delivery = await Delivery.findById(req.params.id)
    .populate('donation')
    .populate('request')
    .populate('donor', 'name phone donorProfile address')
    .populate('ngo', 'name phone ngoProfile address')
    .populate('volunteer', 'name phone volunteerProfile averageRating');

  if (!delivery) {
    throw new AppError(404, 'Delivery assignment not found.', 'NOT_FOUND');
  }

  const userId = req.user._id.toString();
  const isParticipant =
    req.user.role === ROLES.ADMIN ||
    delivery.donor._id.toString() === userId ||
    delivery.ngo._id.toString() === userId ||
    delivery.volunteer?._id.toString() === userId ||
    (req.user.role === ROLES.VOLUNTEER && delivery.status === DELIVERY_STATUSES.OPEN);

  if (!isParticipant) {
    throw new AppError(403, 'Not authorized to view this delivery.', 'FORBIDDEN');
  }

  res.status(200).json({
    success: true,
    delivery
  });
});

export const acceptDeliveryAssignment = asyncHandler(async (req, res) => {
  const now = new Date();

  // Atomic conditional claim prevents two volunteers claiming the same delivery
  const delivery = await Delivery.findOneAndUpdate(
    {
      _id: req.params.id,
      status: DELIVERY_STATUSES.OPEN,
      volunteer: null
    },
    {
      $set: {
        volunteer: req.user._id,
        status: DELIVERY_STATUSES.ASSIGNED,
        assignedAt: now
      },
      $push: {
        timeline: {
          status: DELIVERY_STATUSES.ASSIGNED,
          timestamp: now,
          updatedBy: req.user._id,
          note: `Accepted by volunteer ${req.user.name}.`
        }
      }
    },
    { new: true }
  );

  if (!delivery) {
    throw new AppError(
      409,
      'This delivery assignment has already been claimed or is no longer open.',
      'ALREADY_ASSIGNED'
    );
  }

  const donation = await Donation.findById(delivery.donation);
  if (
    donation &&
    donation.remainingQuantity === 0 &&
    donation.status === DONATION_STATUSES.ACCEPTED
  ) {
    donation.status = DONATION_STATUSES.ASSIGNED;
    donation.statusHistory.push({
      status: DONATION_STATUSES.ASSIGNED,
      changedBy: req.user._id,
      changedAt: now,
      note: `Volunteer ${req.user.name} assigned for pickup.`
    });
    await donation.save();
  }

  await notifyMany([delivery.donor, delivery.ngo], () => ({
    type: 'delivery_assigned',
    title: 'Volunteer assigned for delivery',
    message: `${req.user.name} accepted the pickup and delivery assignment.`,
    relatedDonation: delivery.donation,
    relatedDelivery: delivery._id
  }));

  emitToUser(delivery.donor, 'delivery:updated', {
    deliveryId: delivery._id,
    status: DELIVERY_STATUSES.ASSIGNED
  });
  emitToUser(delivery.ngo, 'delivery:updated', {
    deliveryId: delivery._id,
    status: DELIVERY_STATUSES.ASSIGNED
  });

  res.status(200).json({
    success: true,
    message: 'Delivery assignment accepted.',
    delivery
  });
});

export const confirmDonorPickup = asyncHandler(async (req, res) => {
  const delivery = await Delivery.findById(req.params.id);
  if (!delivery) {
    throw new AppError(404, 'Delivery assignment not found.', 'NOT_FOUND');
  }

  if (delivery.donor.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'Only the listing donor can confirm pickup handoff.', 'FORBIDDEN');
  }

  const now = new Date();
  delivery.donorPickupConfirmed = true;
  delivery.donorPickupConfirmedAt = now;
  delivery.timeline.push({
    status: delivery.status,
    timestamp: now,
    updatedBy: req.user._id,
    note: 'Donor confirmed food handoff at pickup.'
  });
  await delivery.save();

  if (delivery.volunteer) {
    await createNotification({
      recipient: delivery.volunteer,
      type: 'delivery_picked_up',
      title: 'Donor confirmed pickup handoff',
      message: 'The donor confirmed handoff of the donation.',
      relatedDonation: delivery.donation,
      relatedDelivery: delivery._id
    });
  }

  res.status(200).json({
    success: true,
    message: 'Donor pickup confirmation recorded.',
    delivery
  });
});

export const updateDeliveryStatus = asyncHandler(async (req, res) => {
  const { status: nextStatus, notes = '' } = req.body;
  const delivery = await Delivery.findById(req.params.id);

  if (!delivery) {
    throw new AppError(404, 'Delivery assignment not found.', 'NOT_FOUND');
  }

  if (!delivery.volunteer || delivery.volunteer.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'Only the assigned volunteer can update this delivery.', 'FORBIDDEN');
  }

  if (!isValidTransition(VALID_DELIVERY_TRANSITIONS, delivery.status, nextStatus)) {
    throw new AppError(
      400,
      `Invalid delivery status transition from "${delivery.status}" to "${nextStatus}".`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const now = new Date();
  delivery.status = nextStatus;
  if (notes) {
    delivery.volunteerNotes = notes.trim();
  }

  if (req.file) {
    const uploadedProof = await saveUploadedImage(req.file, 'proofs');
    if (uploadedProof) {
      delivery.proofOfDelivery = {
        ...uploadedProof,
        uploadedAt: now
      };
    }
  }

  if (nextStatus === DELIVERY_STATUSES.PICKED_UP) {
    delivery.pickedUpAt = now;
  } else if (nextStatus === DELIVERY_STATUSES.DELIVERED) {
    delivery.deliveredAt = now;
    await User.updateOne(
      { _id: req.user._id },
      { $inc: { 'volunteerProfile.completedDeliveriesCount': 1 } }
    );
  }

  delivery.timeline.push({
    status: nextStatus,
    timestamp: now,
    updatedBy: req.user._id,
    note: notes ? notes.trim() : `Status updated to ${nextStatus}.`
  });
  await delivery.save();

  const donation = await Donation.findById(delivery.donation);
  if (donation && donation.remainingQuantity === 0) {
    if (
      nextStatus === DELIVERY_STATUSES.PICKED_UP &&
      [DONATION_STATUSES.ACCEPTED, DONATION_STATUSES.ASSIGNED].includes(donation.status)
    ) {
      donation.status = DONATION_STATUSES.PICKED_UP;
      donation.statusHistory.push({
        status: DONATION_STATUSES.PICKED_UP,
        changedBy: req.user._id,
        changedAt: now,
        note: 'Volunteer picked up donation from donor.'
      });
      await donation.save();
    } else if (
      nextStatus === DELIVERY_STATUSES.DELIVERED &&
      [
        DONATION_STATUSES.ACCEPTED,
        DONATION_STATUSES.ASSIGNED,
        DONATION_STATUSES.PICKED_UP
      ].includes(donation.status)
    ) {
      donation.status = DONATION_STATUSES.DELIVERED;
      donation.statusHistory.push({
        status: DONATION_STATUSES.DELIVERED,
        changedBy: req.user._id,
        changedAt: now,
        note: 'Volunteer marked delivery as delivered.'
      });
      await donation.save();
    }
  }

  const notifType =
    nextStatus === DELIVERY_STATUSES.DELIVERED
      ? 'delivery_delivered'
      : 'delivery_picked_up';

  await notifyMany([delivery.donor, delivery.ngo], () => ({
    type: notifType,
    title: `Delivery status: ${nextStatus.replace('_', ' ')}`,
    message:
      nextStatus === DELIVERY_STATUSES.DELIVERED
        ? 'Your food delivery has arrived! NGO can now inspect and confirm receipt.'
        : `Delivery is now "${nextStatus.replace('_', ' ')}".`,
    relatedDonation: delivery.donation,
    relatedDelivery: delivery._id
  }));

  emitToUser(delivery.donor, 'delivery:updated', {
    deliveryId: delivery._id,
    status: nextStatus
  });
  emitToUser(delivery.ngo, 'delivery:updated', {
    deliveryId: delivery._id,
    status: nextStatus
  });

  res.status(200).json({
    success: true,
    message: `Delivery updated to ${nextStatus}.`,
    delivery
  });
});

export const uploadProofOfDelivery = asyncHandler(async (req, res) => {
  const delivery = await Delivery.findById(req.params.id);
  if (!delivery) {
    throw new AppError(404, 'Delivery assignment not found.', 'NOT_FOUND');
  }

  if (!delivery.volunteer || delivery.volunteer.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'Only the assigned volunteer can upload proof.', 'FORBIDDEN');
  }

  if (!req.file) {
    throw new AppError(400, 'Please select an image file for proof of delivery.', 'FILE_REQUIRED');
  }

  const uploadedProof = await saveUploadedImage(req.file, 'proofs');
  const now = new Date();

  delivery.proofOfDelivery = {
    ...uploadedProof,
    uploadedAt: now
  };
  delivery.timeline.push({
    status: delivery.status,
    timestamp: now,
    updatedBy: req.user._id,
    note: 'Proof of delivery photo uploaded.'
  });
  await delivery.save();

  res.status(200).json({
    success: true,
    message: 'Proof of delivery uploaded successfully.',
    proofOfDelivery: delivery.proofOfDelivery,
    delivery
  });
});
