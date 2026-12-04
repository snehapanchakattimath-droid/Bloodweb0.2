import crypto from 'crypto';
import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { Hospital } from '../models/Hospital.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { runInTransaction } from '../utils/dbTransaction.js';
import { findMatchingDonors, findMatchingVerifiedInventory } from './matchingService.js';
import { createBulkNotifications, createNotification } from './notificationService.js';

const ACTIVE_STATUSES = ['Pending', 'Under Review', 'Approved', 'Processing'];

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

  // Step 3 & 4: Identify matching verified inventory & preliminary compatible donors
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
    hospitalId: hospitalRecord?._id,
    assignedBloodBankId: payload.assignedBloodBankId || matchedBankIds[0] || undefined,
    patientName: payload.patientName,
    bloodGroup: payload.bloodGroup,
    componentType: payload.componentType,
    requiredUnits: payload.requiredUnits,
    hospitalName: payload.hospitalName,
    city: payload.city,
    requiredDate: new Date(payload.requiredDate),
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

  // Step 5: Notify matching donors (privacy-safe: donor contact is NOT shared with requester)
  const notifications = [];
  for (const donor of matchingDonors) {
    const donorUserId = donor.userId?._id || donor.userId;
    if (!donorUserId || String(donorUserId) === String(user._id)) continue;

    notifications.push({
      recipientUserId: donorUserId,
      type: 'matching_request',
      title: `${isEmergency ? 'URGENT: ' : ''}${payload.bloodGroup} ${payload.componentType} Needed in ${payload.city}`,
      message: `Request ${bloodRequest.requestCode} at ${payload.hospitalName} (${payload.city}) needs ${payload.requiredUnits} unit(s). Open your Requests tab to accept or decline.`,
      relatedModel: 'BloodRequest',
      relatedId: bloodRequest._id,
      priority: payload.urgencyLevel === 'Critical' ? 'critical' : isEmergency ? 'high' : 'medium',
      queueEmail: isEmergency,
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
    notifiedDonorsCount: matchingDonors.length,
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
        const isOwnHospitalRequest =
          existing.hospitalId && String(existing.hospitalId) === String(hospital._id);
        const linkedBank = hospital.linkedBloodBankId;
        const isLinkedToMatchedBank =
          linkedBank &&
          (String(existing.assignedBloodBankId) === String(linkedBank) ||
            existing.matchedBloodBankIds.some((id) => String(id) === String(linkedBank)));

        if (isLinkedToMatchedBank || isOwnHospitalRequest) {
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
  });

  return updated;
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
