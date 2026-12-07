import Notification from '../models/Notification.js';
import { emitToUser } from '../config/socket.js';

export async function createNotification({
  recipient,
  type,
  title,
  message,
  relatedDonation = null,
  relatedRequest = null,
  relatedDelivery = null
}) {
  if (!recipient) return null;

  const doc = await Notification.create({
    recipient,
    type,
    title,
    message,
    relatedDonation,
    relatedRequest,
    relatedDelivery
  });

  emitToUser(recipient, 'notification:new', doc.toObject());
  return doc;
}

export async function notifyMany(recipients, payloadBuilder) {
  if (!Array.isArray(recipients) || recipients.length === 0) return [];
  const tasks = recipients.map((recipientId) =>
    createNotification({
      recipient: recipientId,
      ...payloadBuilder(recipientId)
    })
  );
  return Promise.all(tasks);
}
