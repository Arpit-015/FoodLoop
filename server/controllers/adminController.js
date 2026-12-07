import User from '../models/User.js';
import Donation from '../models/Donation.js';
import DonationRequest from '../models/DonationRequest.js';
import Delivery from '../models/Delivery.js';
import Report from '../models/Report.js';
import {
  DONATION_STATUSES,
  ROLES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  VALID_DONATION_TRANSITIONS,
  isValidTransition
} from '../utils/statusTransitions.js';
import { expireOverdueDonations } from '../services/expirationService.js';
import { createNotification } from '../services/notificationService.js';
import { emitToUser } from '../config/socket.js';

export const getAdminUsers = asyncHandler(async (req, res) => {
  const { role, verificationStatus, isActive, q } = req.query;
  const filter = {};

  if (role) filter.role = role;
  if (verificationStatus) filter.verificationStatus = verificationStatus;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (q && q.trim()) {
    const regex = new RegExp(q.trim(), 'i');
    filter.$or = [
      { name: regex },
      { email: regex },
      { 'donorProfile.organizationName': regex },
      { 'ngoProfile.organizationName': regex }
    ];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).lean();

  res.status(200).json({
    success: true,
    users
  });
});

export const verifyUserAccount = asyncHandler(async (req, res) => {
  const { verificationStatus, verificationNotes = '' } = req.body;
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }
  if (user.role === ROLES.ADMIN) {
    throw new AppError(400, 'Admin accounts do not use organization verification.', 'INVALID_OPERATION');
  }

  user.verificationStatus = verificationStatus;
  user.verificationNotes = verificationNotes.trim();
  user.verifiedAt = new Date();
  user.verifiedBy = req.user._id;
  await user.save();

  const isApproved = verificationStatus === VERIFICATION_STATUSES.VERIFIED;

  await createNotification({
    recipient: user._id,
    type: isApproved ? 'account_verified' : 'account_rejected',
    title: isApproved ? 'Organization account verified!' : 'Verification status updated',
    message: isApproved
      ? 'Your account has been verified by a FoodLoop administrator. You now have full platform access.'
      : `Your verification was marked "${verificationStatus}".${verificationNotes ? ` Note: ${verificationNotes}` : ''}`
  });

  emitToUser(user._id, 'account:verification', {
    verificationStatus
  });

  res.status(200).json({
    success: true,
    message: `User verification status updated to ${verificationStatus}.`,
    user: user.toJSON()
  });
});

export const toggleUserActiveStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }

  if (user._id.toString() === req.user._id.toString()) {
    throw new AppError(400, 'You cannot suspend your own admin account.', 'SELF_SUSPEND_FORBIDDEN');
  }

  user.isActive = Boolean(isActive);
  await user.save();

  res.status(200).json({
    success: true,
    message: user.isActive ? 'User account activated.' : 'User account suspended.',
    user: user.toJSON()
  });
});

export const getAdminDonations = asyncHandler(async (req, res) => {
  await expireOverdueDonations();

  const { status, isFlagged, category, q } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (isFlagged !== undefined) filter.isFlagged = isFlagged === 'true';
  if (category) filter.category = category;
  if (q && q.trim()) {
    const regex = new RegExp(q.trim(), 'i');
    filter.$or = [{ foodName: regex }, { 'pickupAddress.city': regex }];
  }

  const donations = await Donation.find(filter)
    .populate('donor', 'name email donorProfile verificationStatus')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    donations
  });
});

export const moderateDonation = asyncHandler(async (req, res) => {
  const { action, note = '' } = req.body;
  const donation = await Donation.findById(req.params.id);

  if (!donation) {
    throw new AppError(404, 'Donation not found.', 'NOT_FOUND');
  }

  if (action === 'flag') {
    donation.isFlagged = true;
  } else if (action === 'unflag') {
    donation.isFlagged = false;
  } else if (action === 'cancel') {
    if (!isValidTransition(VALID_DONATION_TRANSITIONS, donation.status, DONATION_STATUSES.CANCELLED)) {
      throw new AppError(
        400,
        `Cannot cancel donation in "${donation.status}" state.`,
        'INVALID_STATUS_TRANSITION'
      );
    }
    donation.isFlagged = true;
    donation.status = DONATION_STATUSES.CANCELLED;
    donation.cancellationReason = note || 'Removed by admin moderation';
    donation.statusHistory.push({
      status: DONATION_STATUSES.CANCELLED,
      changedBy: req.user._id,
      changedAt: new Date(),
      note: donation.cancellationReason
    });
  }

  await donation.save();

  await createNotification({
    recipient: donation.donor,
    type: 'system',
    title: `Donation moderation update: ${action}`,
    message: `Administrator updated "${donation.foodName}" (${action}).${note ? ` Reason: ${note}` : ''}`,
    relatedDonation: donation._id
  });

  res.status(200).json({
    success: true,
    message: `Donation ${action} action completed.`,
    donation
  });
});

export const getAdminRequests = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;

  const requests = await DonationRequest.find(filter)
    .populate('donation', 'foodName quantity remainingQuantity unit status')
    .populate('donor', 'name donorProfile.organizationName')
    .populate('ngo', 'name ngoProfile.organizationName')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    requests
  });
});

export const getAdminDeliveries = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;

  const deliveries = await Delivery.find(filter)
    .populate('donation', 'foodName quantity unit status')
    .populate('donor', 'name donorProfile.organizationName')
    .populate('ngo', 'name ngoProfile.organizationName')
    .populate('volunteer', 'name phone volunteerProfile.vehicleType')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    deliveries
  });
});

export const getAdminReports = asyncHandler(async (req, res) => {
  const { status, severity, targetType } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (targetType) filter.targetType = targetType;

  const reports = await Report.find(filter)
    .populate('reporter', 'name email role')
    .populate('targetDonation', 'foodName status isFlagged')
    .populate('targetUser', 'name email role isActive')
    .populate('targetDelivery', 'status')
    .populate('reviewedBy', 'name')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    reports
  });
});

export const resolveReport = asyncHandler(async (req, res) => {
  const { status, adminNotes = '', actionTaken = '', unflagDonation = false } = req.body;
  const report = await Report.findById(req.params.id);

  if (!report) {
    throw new AppError(404, 'Report not found.', 'NOT_FOUND');
  }

  report.status = status;
  report.adminNotes = adminNotes.trim();
  report.actionTaken = actionTaken.trim();
  report.reviewedBy = req.user._id;
  report.reviewedAt = new Date();
  await report.save();

  if (unflagDonation && report.targetDonation) {
    await Donation.updateOne(
      { _id: report.targetDonation },
      { $set: { isFlagged: false } }
    );
  }

  await createNotification({
    recipient: report.reporter,
    type: 'report_update',
    title: `Report status: ${status.replace('_', ' ')}`,
    message: `An administrator updated your report to "${status}".${actionTaken ? ` Action: ${actionTaken}` : ''}`,
    relatedDonation: report.targetDonation || null
  });

  res.status(200).json({
    success: true,
    message: 'Report updated successfully.',
    report
  });
});
