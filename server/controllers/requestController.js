import { BloodRequest } from '../models/BloodRequest.js';
import { Hospital } from '../models/Hospital.js';
import {
  cancelBloodRequest,
  createBloodRequest,
  updateBloodRequestStatus,
} from '../services/requestService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const createRequest = asyncHandler(async (req, res) => {
  const prescriptionDocumentPath = req.file ? `/uploads/${req.file.filename}` : undefined;
  const result = await createBloodRequest({
    user: req.user,
    payload: req.body,
    prescriptionDocumentPath,
  });

  res.status(201).json({
    success: true,
    message: result.bloodRequest.isEmergency
      ? 'Emergency blood request submitted and matching alerts dispatched.'
      : 'Blood request submitted successfully.',
    data: result,
  });
});

export const listRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (req.user.role === 'patient') {
    filter.requesterUserId = req.user._id;
  } else if (req.user.role === 'hospital') {
    const hospital = await Hospital.findOne({ userId: req.user._id }).lean();
    filter.$or = [
      { requesterUserId: req.user._id },
      ...(hospital ? [{ hospitalId: hospital._id }] : []),
      ...(hospital?.linkedBloodBankId
        ? [
            { assignedBloodBankId: hospital.linkedBloodBankId },
            { matchedBloodBankIds: hospital.linkedBloodBankId },
          ]
        : []),
    ];
  } else if (req.user.role !== 'admin') {
    throw new ApiError(403, 'Access denied');
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.urgencyLevel) filter.urgencyLevel = req.query.urgencyLevel;
  if (req.query.bloodGroup) filter.bloodGroup = req.query.bloodGroup;
  if (req.query.city) {
    filter.city = new RegExp(req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const [requests, total] = await Promise.all([
    BloodRequest.find(filter)
      .populate('assignedBloodBankId', 'name city phone')
      .populate('matchedBloodBankIds', 'name city phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    BloodRequest.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      requests,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const getRequestById = asyncHandler(async (req, res) => {
  const request = await BloodRequest.findById(req.params.id)
    .populate('assignedBloodBankId', 'name city address phone email')
    .populate('matchedBloodBankIds', 'name city address phone')
    .populate('donorResponses.donorUserId', 'fullName phone email city')
    .lean();

  if (!request) {
    throw new ApiError(404, 'Blood request not found');
  }

  let hasAccess =
    req.user.role === 'admin' || String(request.requesterUserId) === String(req.user._id);

  if (!hasAccess && req.user.role === 'hospital') {
    const hospital = await Hospital.findOne({ userId: req.user._id }).lean();
    if (hospital) {
      hasAccess =
        String(request.hospitalId) === String(hospital._id) ||
        (hospital.linkedBloodBankId &&
          (String(request.assignedBloodBankId?._id) === String(hospital.linkedBloodBankId) ||
            request.matchedBloodBankIds?.some(
              (b) => String(b._id) === String(hospital.linkedBloodBankId)
            )));
    }
  }

  if (!hasAccess) {
    throw new ApiError(403, 'You are not authorized to view this blood request.');
  }

  // Enforce donor contact privacy: only reveal phone/email if donor consented when accepting OR viewer is admin
  const safeDonorResponses = (request.donorResponses || []).map((dr) => {
    const allowContact =
      req.user.role === 'admin' ||
      (dr.status === 'accepted' && Boolean(dr.shareContactWithRequester));

    return {
      donorProfileId: dr.donorProfileId,
      status: dr.status,
      respondedAt: dr.respondedAt,
      note: dr.note,
      donorName: dr.donorUserId?.fullName || 'Compatible Donor',
      donorCity: dr.donorUserId?.city,
      ...(allowContact
        ? {
            donorPhone: dr.donorUserId?.phone,
            donorEmail: dr.donorUserId?.email,
          }
        : {
            contactProtected: true,
          }),
    };
  });

  res.status(200).json({
    success: true,
    data: {
      request: {
        ...request,
        donorResponses: safeDonorResponses,
      },
    },
  });
});

export const patchRequestStatus = asyncHandler(async (req, res) => {
  const updated = await updateBloodRequestStatus({
    requestId: req.params.id,
    user: req.user,
    payload: req.body,
  });

  res.status(200).json({
    success: true,
    message: `Request status updated to ${updated.status}.`,
    data: { request: updated },
  });
});

export const patchCancelRequest = asyncHandler(async (req, res) => {
  const updated = await cancelBloodRequest({
    requestId: req.params.id,
    user: req.user,
    note: req.body?.note,
  });

  res.status(200).json({
    success: true,
    message: 'Blood request cancelled.',
    data: { request: updated },
  });
});
