import Notification from '../models/Notification.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';

export const getMyNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly = 'false', limit = 30 } = req.query;
  const filter = { recipient: req.user._id };
  if (unreadOnly === 'true') {
    filter.isRead = false;
  }

  const limitNum = Math.min(100, Math.max(1, Number(limit) || 30));

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limitNum).lean(),
    Notification.countDocuments({ recipient: req.user._id, isRead: false })
  ]);

  res.status(200).json({
    success: true,
    unreadCount,
    notifications
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );

  if (!notification) {
    throw new AppError(404, 'Notification not found.', 'NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    notification
  });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  res.status(200).json({
    success: true,
    message: 'All notifications marked as read.'
  });
});
