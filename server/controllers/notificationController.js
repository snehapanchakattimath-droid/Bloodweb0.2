import mongoose from 'mongoose';
import { z } from 'zod';
import { BloodRequest } from '../models/BloodRequest.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { Notification } from '../models/Notification.js';
import {
  alert,
  registerNotificationStream,
  removeNotificationStream,
} from '../services/notificationService.js';
import { startOrUpdateSessionOnDonorAccept } from '../services/trackingService.js';
import { emitNotificationUpdated } from '../services/trackingSocket.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const respondNotificationSchema = z.object({
  action: z.enum(['accept', 'decline']),
  shareContactWithRequester: z.boolean().optional().default(false),
  shareLocation: z.boolean().optional().default(false),
});

function assertValidObjectId(id, label = 'notification ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

function getOwnerFilter(userId) {
  return { $or: [{ recipientUserId: userId }, { user_id: userId }] };
}

function assertNotificationOwnership(notification, userId) {
  const ownerId = String(notification.recipientUserId || notification.user_id || '');
  if (ownerId !== String(userId)) {
    throw new ApiError(403, 'You do not have permission to access or modify this notification.');
  }
}

export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 30, maxLimit: 100 });
  const filter = getOwnerFilter(req.user._id);

  if (req.query.unread === 'true' || req.query.unreadOnly === 'true') {
    filter.isRead = false;
  }
  if (req.query.actionStatus) {
    filter.action_status = req.query.actionStatus;
  }

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({
      ...getOwnerFilter(req.user._id),
      isRead: false,
    }),
  ]);

  res.status(200).json({
    success: true,
    data: {
      notifications,
      unreadCount,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await Notification.countDocuments({
    ...getOwnerFilter(req.user._id),
    isRead: false,
  });

  res.status(200).json({
    success: true,
    data: { unreadCount },
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id);

  const existing = await Notification.findById(req.params.id);
  if (!existing) {
    throw new ApiError(404, 'Notification not found');
  }

  assertNotificationOwnership(existing, req.user._id);

  existing.isRead = true;
  existing.is_read = true;
  existing.readAt = existing.readAt || new Date();
  await existing.save();

  res.status(200).json({
    success: true,
    message: 'Notification marked as read.',
    data: { notification: existing },
  });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { ...getOwnerFilter(req.user._id), isRead: false },
    { $set: { isRead: true, is_read: true, readAt: new Date() } }
  );

  res.status(200).json({
    success: true,
    message: 'All notifications marked as read.',
  });
});

export const respondToNotification = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id);

  const notification = await Notification.findById(req.params.id);
  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  assertNotificationOwnership(notification, req.user._id);

  const requestId = notification.request_id || notification.relatedId;
  if (!['NEW_REQUEST', 'matching_request'].includes(notification.type) || !requestId) {
    throw new ApiError(400, 'This notification does not support accept or decline actions.');
  }

  const { action, shareContactWithRequester, shareLocation } = req.body;
  const desiredStatus = action === 'accept' ? 'accepted' : 'declined';

  // Idempotent double-tap handling
  if (notification.action_status === desiredStatus) {
    return res.status(200).json({
      success: true,
      message: `Offer already ${desiredStatus}.`,
      data: {
        notification,
        alreadyResponded: true,
        offerCreated: false,
      },
    });
  }

  if (notification.action_status && notification.action_status !== 'pending') {
    throw new ApiError(
      409,
      `You already ${notification.action_status} this request.`
    );
  }

  const bloodRequest = await BloodRequest.findById(requestId);
  if (!bloodRequest) {
    throw new ApiError(404, 'Associated blood request not found.');
  }

  if (['Fulfilled', 'Rejected', 'Cancelled'].includes(bloodRequest.status)) {
    throw new ApiError(400, `Cannot respond because request is already ${bloodRequest.status}.`);
  }

  const now = new Date();
  notification.action_status = desiredStatus;
  notification.isRead = true;
  notification.is_read = true;
  notification.readAt = notification.readAt || now;
  await notification.save();

  const donorProfile = await DonorProfile.findOne({ userId: req.user._id }).lean();
  let entry = bloodRequest.donorResponses.find(
    (dr) => String(dr.donorUserId) === String(req.user._id)
  );

  if (!entry) {
    if (!donorProfile) {
      throw new ApiError(403, 'Only registered donors can respond to blood requests.');
    }
    bloodRequest.donorResponses.push({
      donorProfileId: donorProfile._id,
      donorUserId: req.user._id,
      status: desiredStatus,
      shareContactWithRequester: Boolean(shareContactWithRequester),
      respondedAt: now,
    });
    entry = bloodRequest.donorResponses[bloodRequest.donorResponses.length - 1];
  } else {
    entry.status = desiredStatus;
    entry.shareContactWithRequester = Boolean(shareContactWithRequester);
    entry.respondedAt = now;
  }

  if (desiredStatus === 'declined') {
    await bloodRequest.save();
    emitNotificationUpdated(req.user._id, notification.toObject());
    return res.status(200).json({
      success: true,
      message: 'Request declined.',
      data: {
        notification,
        alreadyResponded: false,
        offerCreated: false,
      },
    });
  }

  // Accepted ("I can donate")
  const donorFirstName = String(req.user.fullName || 'Donor').trim().split(/\s+/)[0];
  const donorBloodGroup = donorProfile?.bloodGroup || bloodRequest.bloodGroup;

  const acceptedCount = bloodRequest.donorResponses.filter(
    (dr) => dr.status === 'accepted'
  ).length;
  const reachedTarget = acceptedCount >= bloodRequest.requiredUnits;

  if (reachedTarget) {
    bloodRequest.status = 'Fulfilled';
    bloodRequest.fulfilledUnits = bloodRequest.requiredUnits;
    bloodRequest.statusHistory.push({
      status: 'Fulfilled',
      changedBy: req.user._id,
      note: `Target of ${bloodRequest.requiredUnits} unit(s) met by donor offers`,
      changedAt: now,
    });
  }

  await bloodRequest.save();

  // Initialize tracking session if none active yet
  let trackingSession = null;
  try {
    trackingSession = await startOrUpdateSessionOnDonorAccept({
      bloodRequest,
      donorUser: req.user,
      shareContactWithRequester: Boolean(shareContactWithRequester),
      shareLocation: Boolean(shareLocation),
      locationPermissionStatus: shareLocation ? 'shared' : 'declined',
    });
  } catch {
    // Another donor may already have an active tracking session on multi-unit requests
  }

  // Notify patient (DONOR_OFFER)
  await alert(
    bloodRequest.requesterUserId,
    'DONOR_OFFER',
    bloodRequest._id,
    `${donorFirstName} (${donorBloodGroup}) offered to donate for ${bloodRequest.requestCode} at ${bloodRequest.hospitalName}.`,
    {
      hospital: bloodRequest.hospitalName,
      units: bloodRequest.requiredUnits,
      bloodGroup: donorBloodGroup,
      donorFirstName,
      requestCode: bloodRequest.requestCode,
    },
    {
      title: `Donor Offer Received (${bloodRequest.requestCode})`,
      urgency: 'urgent',
      priority: 'high',
      from_user_id: req.user._id,
      recipientRole: bloodRequest.requesterRole || 'patient',
    }
  );

  // If accepted offers >= requiredUnits, close request and notify everyone involved (REQUEST_FULFILLED)
  if (reachedTarget) {
    await Notification.updateMany(
      {
        $or: [{ request_id: bloodRequest._id }, { relatedId: bloodRequest._id }],
        type: { $in: ['NEW_REQUEST', 'matching_request'] },
        action_status: 'pending',
      },
      { $set: { action_status: null } }
    );

    const involvedIds = new Set([String(bloodRequest.requesterUserId)]);
    if (bloodRequest.hospitalId) {
      const hosp = await Hospital.findById(bloodRequest.hospitalId).select('userId').lean();
      if (hosp?.userId) involvedIds.add(String(hosp.userId));
    }
    for (const dr of bloodRequest.donorResponses || []) {
      if (dr.donorUserId && dr.status !== 'declined') {
        involvedIds.add(String(dr.donorUserId));
      }
    }

    await Promise.all(
      Array.from(involvedIds).map((uid) =>
        alert(
          uid,
          'REQUEST_FULFILLED',
          bloodRequest._id,
          `Request ${bloodRequest.requestCode} at ${bloodRequest.hospitalName} has received enough donor offers (${acceptedCount}/${bloodRequest.requiredUnits} units) and is now fulfilled.`,
          {
            hospital: bloodRequest.hospitalName,
            units: bloodRequest.requiredUnits,
            bloodGroup: bloodRequest.bloodGroup,
            requestCode: bloodRequest.requestCode,
          },
          {
            title: `Request Fulfilled (${bloodRequest.requestCode})`,
            urgency: 'urgent',
            priority: 'high',
            from_user_id: req.user._id,
          }
        )
      )
    );
  }

  emitNotificationUpdated(req.user._id, notification.toObject());

  return res.status(200).json({
    success: true,
    message: 'Thank you! Your donation offer has been sent to the requester.',
    data: {
      notification,
      trackingSession,
      requestStatus: bloodRequest.status,
      alreadyResponded: false,
      offerCreated: true,
    },
  });
});

export const streamNotifications = asyncHandler(async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  registerNotificationStream(req.user._id, res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeNotificationStream(req.user._id, res);
  });
});
