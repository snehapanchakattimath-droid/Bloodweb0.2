import { Notification } from '../models/Notification.js';
import { sendSms } from './smsService.js';
import { emitUserNotification } from './trackingSocket.js';

const sseClients = new Map();

export function registerNotificationStream(userId, res) {
  const key = String(userId);
  if (!sseClients.has(key)) {
    sseClients.set(key, new Set());
  }
  sseClients.get(key).add(res);
}

export function removeNotificationStream(userId, res) {
  const key = String(userId);
  const clients = sseClients.get(key);
  if (!clients) return;
  clients.delete(res);
  if (clients.size === 0) {
    sseClients.delete(key);
  }
}

function pushRealtimeNotification(notification) {
  const key = String(notification.recipientUserId || notification.user_id);

  // Socket.IO user room push
  emitUserNotification(key, notification);

  // SSE stream push
  const clients = sseClients.get(key);
  if (!clients || clients.size === 0) return;

  const payload = `event: notification\ndata: ${JSON.stringify(notification)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

// Disabled-by-default channel hooks (configured via env flags when enabled)
async function dispatchEmailHook(_notification, _options = {}) {
  if (process.env.ENABLE_EMAIL_NOTIFICATIONS !== 'true') return false;
  return true;
}

async function dispatchSmsWhatsappHook(notification, options = {}) {
  const smsEnabled = Boolean(options.queueSms && options.smsPhone);
  if (!smsEnabled && process.env.ENABLE_WHATSAPP_NOTIFICATIONS !== 'true') {
    return false;
  }
  if (smsEnabled) {
    await sendSms({
      to: options.smsPhone,
      body: options.smsBody || `${notification.title}: ${notification.message}`,
      recipientUserId: notification.recipientUserId,
      recipientRole: options.recipientRole || 'patient',
      relatedRequestId:
        notification.relatedModel === 'BloodRequest' ? notification.relatedId : undefined,
      sentByUserId: options.sentByUserId,
    });
  }
  return true;
}

async function dispatchWebPushHook(_notification, _options = {}) {
  if (process.env.ENABLE_WEB_PUSH !== 'true') return false;
  return true;
}

async function dispatchExternalChannels(notification, options = {}) {
  await Promise.all([
    dispatchEmailHook(notification, options),
    dispatchSmsWhatsappHook(notification, options),
    dispatchWebPushHook(notification, options),
  ]);
  return true;
}

function normalizeUrgency(urgency, priority) {
  const raw = String(urgency || priority || '').trim().toLowerCase();
  if (raw === 'critical') return 'critical';
  if (raw === 'urgent' || raw === 'high') return 'urgent';
  return 'normal';
}

function priorityFromUrgency(urgency) {
  if (urgency === 'critical') return 'critical';
  if (urgency === 'urgent') return 'high';
  return 'medium';
}

export async function createNotification({
  recipientUserId,
  user_id,
  type,
  title,
  message,
  relatedModel = 'None',
  relatedId = undefined,
  request_id = undefined,
  from_user_id = undefined,
  urgency = undefined,
  payload = undefined,
  action_status = null,
  priority = 'medium',
  queueEmail = false,
  queueSms = false,
  smsPhone = '',
  smsBody = '',
  recipientRole = 'patient',
  sentByUserId = undefined,
}) {
  const targetUserId = recipientUserId || user_id;
  if (!targetUserId) return null;

  const targetRequestId = relatedId || request_id;
  const resolvedModel = targetRequestId && relatedModel === 'None' ? 'BloodRequest' : relatedModel;
  const normalizedUrgency = normalizeUrgency(urgency, priority);

  const notification = await Notification.create({
    recipientUserId: targetUserId,
    user_id: targetUserId,
    type,
    title,
    message,
    relatedModel: resolvedModel,
    relatedId: targetRequestId,
    request_id: resolvedModel === 'BloodRequest' ? targetRequestId : undefined,
    from_user_id: from_user_id || sentByUserId,
    urgency: normalizedUrgency,
    payload,
    action_status,
    priority: priority || priorityFromUrgency(normalizedUrgency),
    isRead: false,
    is_read: false,
    deliveryChannels: {
      inApp: true,
      emailQueued: queueEmail,
      smsQueued: queueSms,
    },
  });

  const plain = notification.toObject();
  pushRealtimeNotification(plain);
  await dispatchExternalChannels(notification, {
    queueSms,
    smsPhone,
    smsBody,
    recipientRole,
    sentByUserId: sentByUserId || from_user_id,
  });
  return notification;
}

export async function createBulkNotifications(items = []) {
  if (!items.length) return [];

  const validItems = items.filter((item) => item.recipientUserId || item.user_id);
  if (!validItems.length) return [];

  const docs = validItems.map((item) => {
    const targetUserId = item.recipientUserId || item.user_id;
    const targetRequestId = item.relatedId || item.request_id;
    const resolvedModel =
      targetRequestId && (!item.relatedModel || item.relatedModel === 'None')
        ? 'BloodRequest'
        : item.relatedModel || 'None';
    const normalizedUrgency = normalizeUrgency(item.urgency, item.priority);

    return {
      recipientUserId: targetUserId,
      user_id: targetUserId,
      type: item.type,
      title: item.title,
      message: item.message,
      relatedModel: resolvedModel,
      relatedId: targetRequestId,
      request_id: resolvedModel === 'BloodRequest' ? targetRequestId : undefined,
      from_user_id: item.from_user_id || item.sentByUserId,
      urgency: normalizedUrgency,
      payload: item.payload,
      action_status: item.action_status ?? null,
      priority: item.priority || priorityFromUrgency(normalizedUrgency),
      isRead: false,
      is_read: false,
      deliveryChannels: {
        inApp: true,
        emailQueued: Boolean(item.queueEmail),
        smsQueued: Boolean(item.queueSms),
      },
    };
  });

  const inserted = await Notification.insertMany(docs);

  for (let i = 0; i < inserted.length; i += 1) {
    const doc = inserted[i];
    const meta = validItems[i];
    pushRealtimeNotification(doc.toObject());
    if (meta.queueSms && meta.smsPhone) {
      await dispatchExternalChannels(doc, meta);
    }
  }

  return inserted;
}

/**
 * Central notification helper.
 * Supports both positional: alert(user_id, type, request_id, message, payload, options)
 * and object form: alert({ recipientUserId, type, title, message, ... })
 */
export async function alert(userIdOrOptions, typeArg, requestIdArg, messageArg, payloadArg, extraOptions = {}) {
  if (userIdOrOptions && typeof userIdOrOptions === 'object' && !userIdOrOptions._bsontype) {
    const opts = userIdOrOptions;
    return createNotification({
      relatedModel: 'BloodRequest',
      priority: 'high',
      ...opts,
    });
  }

  const user_id = userIdOrOptions;
  const type = typeArg;
  const request_id = requestIdArg;
  const message = messageArg;
  const payload = payloadArg;

  return createNotification({
    recipientUserId: user_id,
    user_id,
    type,
    request_id,
    relatedId: request_id,
    relatedModel: request_id ? 'BloodRequest' : 'None',
    title: extraOptions.title || `${type.replace(/_/g, ' ')}`,
    message,
    payload,
    urgency: extraOptions.urgency,
    from_user_id: extraOptions.from_user_id,
    action_status: extraOptions.action_status ?? null,
    priority: extraOptions.priority || 'high',
    queueEmail: Boolean(extraOptions.queueEmail),
    queueSms: Boolean(extraOptions.queueSms),
    smsPhone: extraOptions.smsPhone || '',
    recipientRole: extraOptions.recipientRole || 'patient',
    sentByUserId: extraOptions.sentByUserId || extraOptions.from_user_id,
  });
}
