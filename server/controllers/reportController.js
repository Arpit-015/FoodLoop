import Report from '../models/Report.js';
import Donation from '../models/Donation.js';
import User from '../models/User.js';
import Delivery from '../models/Delivery.js';
import { ROLES } from '../constants/domain.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { notifyMany } from '../services/notificationService.js';

export const createReport = asyncHandler(async (req, res) => {
  const { targetType, targetId, reason, description, severity = 'medium' } = req.body;

  const payload = {
    reporter: req.user._id,
    targetType,
    reason,
    description: description.trim(),
    severity
  };

  if (targetType === 'donation') {
    const donation = await Donation.findById(targetId);
    if (!donation) {
      throw new AppError(404, 'Reported donation not found.', 'NOT_FOUND');
    }
    payload.targetDonation = donation._id;

    if (['food_safety_concern', 'expired_food', 'fake_listing'].includes(reason)) {
      donation.isFlagged = true;
      await donation.save();
    }
  } else if (targetType === 'user') {
    const user = await User.findById(targetId);
    if (!user) {
      throw new AppError(404, 'Reported user not found.', 'NOT_FOUND');
    }
    payload.targetUser = user._id;
  } else if (targetType === 'delivery') {
    const delivery = await Delivery.findById(targetId);
    if (!delivery) {
      throw new AppError(404, 'Reported delivery not found.', 'NOT_FOUND');
    }
    payload.targetDelivery = delivery._id;
  }

  const report = await Report.create(payload);

  const admins = await User.find({ role: ROLES.ADMIN, isActive: true }).select('_id');
  await notifyMany(
    admins.map((a) => a._id),
    () => ({
      type: 'report_update',
      title: `New ${severity} safety/moderation report`,
      message: `${req.user.name} reported a ${targetType} for ${reason.replace(/_/g, ' ')}.`,
      relatedDonation: payload.targetDonation || null,
      relatedDelivery: payload.targetDelivery || null
    })
  );

  res.status(201).json({
    success: true,
    message: 'Report submitted to FoodLoop administrators.',
    report
  });
});

export const getMyReports = asyncHandler(async (req, res) => {
  const reports = await Report.find({ reporter: req.user._id })
    .populate('targetDonation', 'foodName status')
    .populate('targetUser', 'name role')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    reports
  });
});
