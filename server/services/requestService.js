import crypto from 'crypto';
import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { Hospital } from '../models/Hospital.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { runInTransaction } from '../utils/dbTransaction.js';
import { hasKnownCityCoordinates, isValidCoordinates, resolveHospitalLocation } from '../utils/geo.js';
import { findMatchingDonors, findMatchingVerifiedInventory } from './matchingService.js';
import { createBulkNotifications, createNotification } from './notificationService.js';

const ACTIVE_STATUSES = ['Pending', 'Under Review', 'Approved', 'Processing'];
const MAX_OPEN_REQUESTS_PER_PATIENT = 3;

const ALLOWED_TRANSITIONS = {
  Pending: ['Under Review', 'Approved', 'Rejected', 'Cancelled'],
  'Under Review': ['Approved', 'Rejected', 'Cancelled'],
  Approved: ['Processing', 'Fulfilled', 'Rejected', 'Cancelled'],
  Processing: ['Fulfilled', 'Rejected'],
  Fulfilled: [],
  Rejected: [],
  Cancelled: [],
};

function generateRequestCode() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `REQ-${datePart}-${randPart}`;
}

export async function createBloodRequest({ user, payload, prescriptionDocumentPath }) {
  if (!['patient', 'hospital'].includes(user.role)) {
    throw new ApiError(403, 'Only patients and verified hospitals can submit blood requests.');
  }

  let hospitalRecord = null;
  if (user.role === 'hospital') {
    hospitalRecord = await Hospital.findOne({ userId: user._id });
    if (!hospitalRecord || hospitalRecord.verificationStatus !== 'verified') {
      throw new ApiError(
        403,
        'Only verified hospital accounts can submit institutional blood requests.'
      );
    }
  } else if (user.role === 'patient') {
    const openRequestsCount = await BloodRequest.countDocuments({
      requesterUserId: user._id,
      status: { $in: ACTIVE_STATUSES },
    });
    if (openRequestsCount >= MAX_OPEN_REQUESTS_PER_PATIENT) {
      throw new ApiError(
        429,
        `You can have at most ${MAX_OPEN_REQUESTS_PER_PATIENT} open blood requests at a time.`
      );
    }
  }

  // Prevent duplicate active requests
  const duplicate = await BloodRequest.findOne({
    requesterUserId: user._id,
    patientName: new RegExp(`^${payload.patientName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    bloodGroup: payload.bloodGroup,
    componentType: payload.componentType,
    hospitalName: new RegExp(`^${payload.hospitalName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    city: new RegExp(`^${payload.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    status: { $in: ACTIVE_STATUSES },
  });

  if (duplicate) {
    throw new ApiError(
      409,
      `An active request (${duplicate.requestCode}) already exists for this patient, blood group, and hospital.`
    );
  }

  const isEmergency =
    Boolean(payload.isEmergency) ||
    payload.urgencyLevel === 'Urgent' ||
    payload.urgencyLevel === 'Critical';

  let matchedHospital = hospitalRecord;
  if (!matchedHospital && payload.hospitalName) {
    matchedHospital = await Hospital.findOne({
      hospitalName: new RegExp(`^${payload.hospitalName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      verificationStatus: 'verified',
    }).lean();
  }

  const hasExplicitCoords =
    payload.hospitalLat !== undefined &&
    payload.hospitalLng !== undefined &&
    isValidCoordinates(Number(payload.hospitalLat), Number(payload.hospitalLng));

  const hospitalLocation = hasExplicitCoords
    ? {
        type: 'Point',
        coordinates: [Number(payload.hospitalLng), Number(payload.hospitalLat)],
      }
    : resolveHospitalLocation(matchedHospital, {
        city: payload.city,
        hospitalLocation: payload.hospitalLocation,
      });

  let requiredDateObj = new Date(payload.requiredDate);
  if (
    payload.neededByTime &&
    /^\d{2}:\d{2}$/.test(payload.neededByTime) &&
    typeof payload.requiredDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(payload.requiredDate)
  ) {
    requiredDateObj = new Date(`${payload.requiredDate}T${payload.neededByTime}:00`);
  }

  const hasReliableLocation =
    hasExplicitCoords ||
    Boolean(
      matchedHospital?.location?.coordinates?.length === 2 &&
        isValidCoordinates(
          matchedHospital.location.coordinates[1],
          matchedHospital.location.coordinates[0]
        )
    ) ||
    hasKnownCityCoordinates(payload.city);

  // Step 3 & 4: Identify matching verified inventory & eligible nearby compatible donors
  const [{ exactMatches, compatibleMatches }, matchingDonors] = await Promise.all([
    findMatchingVerifiedInventory({
      bloodGroup: payload.bloodGroup,
      componentType: payload.componentType,
      city: payload.city,
      minUnits: 1,
      includeCompatible: true,
    }),
    findMatchingDonors({
      bloodGroup: payload.bloodGroup,
      componentType: payload.componentType,
      city: payload.city,
      hospitalLocation: hasReliableLocation ? hospitalLocation : null,
      urgencyLevel: payload.urgencyLevel,
    }),
  ]);

  const matchedBankIds = Array.from(
    new Set(
      [...exactMatches, ...compatibleMatches].map((m) => String(m.bloodBank._id))
    )
  );

  const donorResponses = matchingDonors.map((d) => ({
    donorProfileId: d._id,
    donorUserId: d.userId?._id || d.userId,
    status: 'notified',
    shareContactWithRequester: false,
  }));

  const bloodRequest = await BloodRequest.create({
    requestCode: generateRequestCode(),
    requesterUserId: user._id,
    requesterRole: user.role,
    hospitalId: hospitalRecord?._id || matchedHospital?._id,
    assignedBloodBankId: payload.assignedBloodBankId || matchedBankIds[0] || undefined,
    patientName: payload.patientName,
    bloodGroup: payload.bloodGroup,
    componentType: payload.componentType,
    requiredUnits: payload.requiredUnits,
    hospitalName: payload.hospitalName,
    city: payload.city,
    hospitalLocation,
    requiredDate: requiredDateObj,
    urgencyLevel: payload.urgencyLevel,
    isEmergency,
    contactPhone: payload.contactPhone,
    contactEmail: payload.contactEmail || user.email,
    additionalNotes: payload.additionalNotes,
    prescriptionDocumentPath,
    status: 'Pending',
    matchedBloodBankIds: matchedBankIds,
    donorResponses,
    statusHistory: [
      {
        status: 'Pending',
        changedBy: user._id,
        note: isEmergency ? 'Emergency blood request submitted' : 'Blood request submitted',
      },
    ],
  });

  // Step 5: Notify matching donors (privacy-safe: first name & hospital only; never patient phone or full name)
  const patientFirstName =
    String(payload.patientName || user.fullName || 'Patient').trim().split(/\s+/)[0] || 'Patient';
  const normalizedUrgency = String(payload.urgencyLevel || 'Normal').trim().toLowerCase();

  const notifications = [];
  let donorNotificationsCount = 0;
  for (const donor of matchingDonors) {
    const donorUserId = donor.userId?._id || donor.userId;
    if (!donorUserId || String(donorUserId) === String(user._id)) continue;

    donorNotificationsCount += 1;
    const distanceText = donor.distanceText || payload.city;
    notifications.push({
      recipientUserId: donorUserId,
      user_id: donorUserId,
      type: 'NEW_REQUEST',
      request_id: bloodRequest._id,
      from_user_id: user._id,
      urgency: normalizedUrgency,
      action_status: 'pending',
      title: `${isEmergency ? 'URGENT: ' : ''}${payload.bloodGroup} Needed at ${payload.hospitalName}`,
      message: `${patientFirstName} needs ${payload.requiredUnits} unit(s) of ${payload.bloodGroup} (${payload.componentType}) at ${payload.hospitalName} (${distanceText}).`,
      relatedModel: 'BloodRequest',
      relatedId: bloodRequest._id,
      priority: payload.urgencyLevel === 'Critical' ? 'critical' : isEmergency ? 'high' : 'medium',
      payload: {
        hospital: payload.hospitalName,
        distance: distanceText,
        distanceMeters: donor.distanceMeters ?? null,
        units: payload.requiredUnits,
        bloodGroup: payload.bloodGroup,
        componentType: payload.componentType,
        patientFirstName,
        requestCode: bloodRequest.requestCode,
        neededBy: requiredDateObj,
      },
      queueEmail: isEmergency,
      queueSms: isEmergency,
      smsPhone: donor.userId?.phone || '',
      recipientRole: 'donor',
      sentByUserId: user._id,
    });
  }

  // Notify admins
  const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
  for (const admin of admins) {
    notifications.push({
      recipientUserId: admin._id,
      type: 'request_status',
      title: `New ${payload.urgencyLevel} Blood Request (${bloodRequest.requestCode})`,
      message: `${payload.bloodGroup} ${payload.componentType} (${payload.requiredUnits} units) requested for ${payload.hospitalName}, ${payload.city}.`,
      relatedModel: 'BloodRequest',
      relatedId: bloodRequest._id,
      priority: payload.urgencyLevel === 'Critical' ? 'critical' : 'medium',
    });
  }

  await createBulkNotifications(notifications);

  return {
    bloodRequest,
    matchedInventoryCount: exactMatches.length + compatibleMatches.length,
    notifiedDonorsCount: donorNotificationsCount,
  };
}

export async function updateBloodRequestStatus({ requestId, user, payload }) {
  const existing = await BloodRequest.findById(requestId);
  if (!existing) {
    throw new ApiError(404, 'Blood request not found');
  }

  const nextStatus = payload.status;
  if (nextStatus === existing.status) {
    throw new ApiError(400, `Request is already in ${nextStatus} status`);
  }

  const allowedNext = ALLOWED_TRANSITIONS[existing.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new ApiError(
      400,
      `Invalid status transition from ${existing.status} to ${nextStatus}`
    );
  }

  // Role authorization check for status transitions
  if (nextStatus === 'Cancelled') {
    const isOwner = String(existing.requesterUserId) === String(user._id);
    if (!isOwner && user.role !== 'admin') {
      throw new ApiError(403, 'Only the requester or an admin can cancel this request');
    }
  } else {
    // Only admin or verified hospital staff linked to assigned/matched blood bank can review/fulfill
    let authorizedReviewer = user.role === 'admin';
    if (user.role === 'hospital') {
      const hospital = await Hospital.findOne({ userId: user._id });
      if (hospital && hospital.verificationStatus === 'verified') {
        const linkedBank = hospital.linkedBloodBankId;
        const isLinkedToMatchedBank =
          linkedBank &&
          (String(existing.assignedBloodBankId) === String(linkedBank) ||
            existing.matchedBloodBankIds.some((id) => String(id) === String(linkedBank)));

        if (isLinkedToMatchedBank) {
          authorizedReviewer = true;
        }
      }
    }

    if (!authorizedReviewer) {
      throw new ApiError(403, 'You are not authorized to change the status of this blood request');
    }
  }

  const updated = await runInTransaction(async (session) => {
    const opts = session ? { session } : {};
    const reqDoc = await BloodRequest.findById(requestId, null, opts);
    if (!reqDoc) throw new ApiError(404, 'Blood request not found');

    if (payload.assignedBloodBankId) {
      const bank = await BloodBank.findById(payload.assignedBloodBankId, null, opts);
      if (!bank || !bank.isVerified) {
        throw new ApiError(400, 'Assigned blood bank must exist and be verified');
      }
      reqDoc.assignedBloodBankId = bank._id;
    }

    // Deduct verified inventory atomically on Fulfilled if an assigned/matched blood bank has stock
    if (nextStatus === 'Fulfilled' && reqDoc.fulfilledUnits < reqDoc.requiredUnits) {
      const targetBankId = reqDoc.assignedBloodBankId || reqDoc.matchedBloodBankIds?.[0];
      if (targetBankId) {
        let remainingToIssue = reqDoc.requiredUnits - reqDoc.fulfilledUnits;
        const now = new Date();
        const batches = await BloodInventory.find(
          {
            bloodBankId: targetBankId,
            bloodGroup: reqDoc.bloodGroup,
            componentType: reqDoc.componentType,
            verified: true,
            expiryDate: { $gt: now },
            unitsAvailable: { $gt: 0 },
            stockStatus: { $in: ['available', 'low_stock', 'reserved'] },
          },
          null,
          opts
        ).sort({ expiryDate: 1 });

        for (const batch of batches) {
          if (remainingToIssue <= 0) break;
          const deduct = Math.min(batch.unitsAvailable, remainingToIssue);
          const previousUnits = batch.unitsAvailable;
          batch.unitsAvailable -= deduct;
          batch.lastUpdatedBy = user._id;
          await batch.save(opts);

          await InventoryTransaction.create(
            [
              {
                inventoryId: batch._id,
                bloodBankId: batch.bloodBankId,
                bloodGroup: batch.bloodGroup,
                componentType: batch.componentType,
                transactionType: 'issue',
                unitsChanged: -deduct,
                previousUnits,
                newUnits: batch.unitsAvailable,
                relatedRequestId: reqDoc._id,
                performedBy: user._id,
                reason: `Issued for request ${reqDoc.requestCode}`,
              },
            ],
            opts
          );

          reqDoc.fulfilledUnits += deduct;
          remainingToIssue -= deduct;
        }
      }
    }

    reqDoc.status = nextStatus;
    if (nextStatus === 'Rejected') {
      reqDoc.rejectionReason = payload.rejectionReason;
    }
    if (['Under Review', 'Approved', 'Processing', 'Fulfilled', 'Rejected'].includes(nextStatus)) {
      reqDoc.reviewedBy = user._id;
      reqDoc.reviewedAt = new Date();
    }

    reqDoc.statusHistory.push({
      status: nextStatus,
      changedBy: user._id,
      note: payload.note || payload.rejectionReason || `Status changed to ${nextStatus}`,
      changedAt: new Date(),
    });

    await reqDoc.save(opts);
    return reqDoc;
  });

  // Notify requester
  if (['Fulfilled', 'Rejected', 'Cancelled'].includes(nextStatus)) {
    await Notification.updateMany(
      {
        $or: [{ request_id: updated._id }, { relatedId: updated._id }],
        type: { $in: ['NEW_REQUEST', 'matching_request'] },
        action_status: 'pending',
      },
      { $set: { action_status: null } }
    );
  }

  const typeMap = {
    Approved: 'request_approved',
    Rejected: 'request_rejected',
  };

  await createNotification({
    recipientUserId: updated.requesterUserId,
    type: typeMap[nextStatus] || 'request_status',
    title: `Request ${updated.requestCode} is now ${nextStatus}`,
    message:
      nextStatus === 'Rejected'
        ? `Your blood request (${updated.requestCode}) was rejected: ${updated.rejectionReason}`
        : `Your ${updated.bloodGroup} ${updated.componentType} request (${updated.requestCode}) status updated to ${nextStatus}.`,
    relatedModel: 'BloodRequest',
    relatedId: updated._id,
    priority: nextStatus === 'Approved' || nextStatus === 'Fulfilled' ? 'high' : 'medium',
    queueSms: ['Approved', 'Processing', 'Fulfilled', 'Rejected'].includes(nextStatus),
    smsPhone: updated.contactPhone,
    recipientRole: 'patient',
    sentByUserId: user._id,
  });

  return updated;
}

export async function sendRequestSmsAlert({ requestId, user, target = 'both', customMessage = '' }) {
  const bloodRequest = await BloodRequest.findById(requestId).populate(
    'donorResponses.donorUserId',
    'fullName phone'
  );
  if (!bloodRequest) {
    throw new ApiError(404, 'Blood request not found');
  }

  let authorized = user.role === 'admin';
  let senderLabel = 'Bloodweb Blood Bank';

  if (user.role === 'hospital') {
    const hospital = await Hospital.findOne({ userId: user._id }).lean();
    if (!hospital || hospital.verificationStatus !== 'verified') {
      throw new ApiError(403, 'Verified hospital account required to send SMS alerts');
    }
    senderLabel = hospital.hospitalName;
    const isOwn = bloodRequest.hospitalId && String(bloodRequest.hospitalId) === String(hospital._id);
    const isRequester = String(bloodRequest.requesterUserId) === String(user._id);
    const linkedBank = hospital.linkedBloodBankId;
    const isMatchedBank =
      linkedBank &&
      (String(bloodRequest.assignedBloodBankId) === String(linkedBank) ||
        bloodRequest.matchedBloodBankIds.some((id) => String(id) === String(linkedBank)));
    if (isOwn || isRequester || isMatchedBank) {
      authorized = true;
    }
  }

  if (!authorized) {
    throw new ApiError(403, 'You are not authorized to send SMS alerts for this request');
  }

  const results = [];
  const trimmedMsg = customMessage?.trim();

  if (target === 'patient' || target === 'both') {
    const patientMsg =
      trimmedMsg ||
      `${senderLabel}: Update for your ${bloodRequest.bloodGroup} ${bloodRequest.componentType} request (${bloodRequest.requestCode}). Status: ${bloodRequest.status}.`;
    await createNotification({
      recipientUserId: bloodRequest.requesterUserId,
      type: 'request_status',
      title: `SMS Alert from ${senderLabel} (${bloodRequest.requestCode})`,
      message: patientMsg,
      relatedModel: 'BloodRequest',
      relatedId: bloodRequest._id,
      priority: 'high',
      queueSms: true,
      smsPhone: bloodRequest.contactPhone,
      smsBody: patientMsg,
      recipientRole: 'patient',
      sentByUserId: user._id,
    });
    results.push({ role: 'patient', phone: bloodRequest.contactPhone });
  }

  if (target === 'donors' || target === 'both') {
    const donorNotifications = [];
    for (const dr of bloodRequest.donorResponses || []) {
      const donorUser = dr.donorUserId;
      if (!donorUser?._id || dr.status === 'declined') continue;

      const donorMsg =
        trimmedMsg ||
        `${senderLabel}: Urgent ${bloodRequest.bloodGroup} ${bloodRequest.componentType} needed for request ${bloodRequest.requestCode} in ${bloodRequest.city}. Please respond in Bloodweb.`;

      donorNotifications.push({
        recipientUserId: donorUser._id,
        type: 'matching_request',
        title: `Hospital SMS Alert (${bloodRequest.requestCode})`,
        message: donorMsg,
        relatedModel: 'BloodRequest',
        relatedId: bloodRequest._id,
        priority: 'high',
        queueSms: Boolean(donorUser.phone),
        smsPhone: donorUser.phone || '',
        smsBody: donorMsg,
        recipientRole: 'donor',
        sentByUserId: user._id,
      });

      if (donorUser.phone) {
        results.push({ role: 'donor', phone: donorUser.phone });
      }
    }

    if (donorNotifications.length > 0) {
      await createBulkNotifications(donorNotifications);
    }
  }

  return {
    requestCode: bloodRequest.requestCode,
    sentCount: results.length,
    targets: results,
  };
}

export async function cancelBloodRequest({ requestId, user, note }) {
  return updateBloodRequestStatus({
    requestId,
    user,
    payload: {
      status: 'Cancelled',
      note: note || 'Cancelled by requester',
    },
  });
}
