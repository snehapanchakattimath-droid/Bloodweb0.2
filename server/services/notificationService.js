import { Notification } from '../models/Notification.js';

/**
 * Future-ready notification dispatcher.
 * In-app notifications are persisted immediately; email/SMS hooks can be wired
 * to external providers (e.g., Nodemailer, SendGrid, Twilio) via queue flags.
 */
async function dispatchExternalChannels(_notification) {
  // Extension point for async email/SMS worker queues
  return true;
}

export async function createNotification({
  recipientUserId,
  type,
  title,
  message,
  relatedModel = 'None',
  relatedId = undefined,
  priority = 'medium',
  queueEmail = false,
  queueSms = false,
}) {
  if (!recipientUserId) return null;

  const notification = await Notification.create({
    recipientUserId,
    type,
    title,
    message,
    relatedModel,
    relatedId,
    priority,
    deliveryChannels: {
      inApp: true,
      emailQueued: queueEmail,
      smsQueued: queueSms,
    },
  });

  await dispatchExternalChannels(notification);
  return notification;
}

export async function createBulkNotifications(items = []) {
  if (!items.length) return [];

  const docs = items
    .filter((item) => item.recipientUserId)
    .map((item) => ({
      recipientUserId: item.recipientUserId,
      type: item.type,
      title: item.title,
      message: item.message,
      relatedModel: item.relatedModel || 'None',
      relatedId: item.relatedId,
      priority: item.priority || 'medium',
      deliveryChannels: {
        inApp: true,
        emailQueued: Boolean(item.queueEmail),
        smsQueued: Boolean(item.queueSms),
      },
    }));

  if (!docs.length) return [];
  return Notification.insertMany(docs);
}
