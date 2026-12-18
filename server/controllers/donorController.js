import { BloodRequest } from '../models/BloodRequest.js';
import { Donation } from '../models/Donation.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Notification } from '../models/Notification.js';
import { TrackingSession } from '../models/TrackingSession.js';
import { User } from '../models/User.js';
import { createNotification } from '../services/notificationService.js';
import { startOrUpdateSessionOnDonorAccept } from '../services/trackingService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

function sanitizeDonorForViewer(donor, viewerRole, viewerUserId) {
  const isOwner = String(donor.userId?._id || donor.userId) === String(viewerUserId);
  const isAdmin = viewerRole === 'admin';
  const canShareContact =
    isOwner || isAdmin || Boolean(donor.privacySettings?.consentToShareContact);

  return {
    _id: donor._id,
    userId: donor.userId?._id || donor.userId,
    fullName: donor.userId?.fullName || 'Registered Donor',
    bloodGroup: donor.bloodGroup,
    city: donor.city,
    gender: donor.gender,
    age: donor.computedAge || donor.age || null,
    availabilityStatus: donor.availabilityStatus,
    medicalEligibility: {
      screeningStatus: donor.medicalEligibility?.screeningStatus || 'pending_screening',
      lastScreenedAt: donor.medicalEligibility?.lastScreenedAt || null,
    },
    totalDonations: donor.totalDonations || 0,
    lastDonationDate: donor.lastDonationDate || null,
    privacySettings: {
      consentToShareContact: Boolean(donor.privacySettings?.consentToShareContact),
    },
    ...(canShareContact
      ? {
          email: donor.userId?.email,
          phone: donor.userId?.phone,
          address: donor.address,
        }
      : {
          contactProtected: true,
        }),
  };
}

export const listDonors = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (req.query.bloodGroup) filter.bloodGroup = req.query.bloodGroup;
  if (req.query.city) {
    filter.city = new RegExp(req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (req.query.availabilityStatus) {
    filter.availabilityStatus = req.query.availabilityStatus;
  } else if (req.user?.role !== 'admin') {
    filter.availabilityStatus = 'available';
  }

  const [donors, total] = await Promise.all([
    DonorProfile.find(filter)
      .populate('userId', 'fullName email phone city status')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit),
    DonorProfile.countDocuments(filter),
  ]);

  const sanitized = donors
    .filter((d) => d.userId && d.userId.status !== 'suspended')
    .map((d) => sanitizeDonorForViewer(d, req.user?.role, req.user?._id));

  res.status(200).json({
    success: true,
    data: {
      donors: sanitized,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const getMyDonorProfile = asyncHandler(async (req, res) => {
  const profile = await DonorProfile.findOne({ userId: req.user._id }).populate(
    'userId',
    'fullName email phone city status isVerified'
  );
  if (!profile) {
    throw new ApiError(404, 'Donor profile not found');
  }

  res.status(200).json({
    success: true,
    data: { donor: profile },
  });
});

export const getDonorById = asyncHandler(async (req, res) => {
  const donor = await DonorProfile.findById(req.params.id).populate(
    'userId',
    'fullName email phone city status'
  );
  if (!donor || !donor.userId || (donor.userId.status === 'suspended' && req.user?.role !== 'admin')) {
    throw new ApiError(404, 'Donor profile not found');
  }

  res.status(200).json({
    success: true,
    data: { donor: sanitizeDonorForViewer(donor, req.user?.role, req.user?._id) },
  });
});

export const updateDonorProfile = asyncHandler(async (req, res) => {
  const [user, profile] = await Promise.all([
    User.findById(req.user._id),
    DonorProfile.findOne({ userId: req.user._id }),
  ]);

  if (!user || !profile) {
    throw new ApiError(404, 'Donor profile not found');
  }

  if (req.body.fullName) user.fullName = req.body.fullName;
  if (req.body.phone) user.phone = req.body.phone;
  if (req.body.city) user.city = req.body.city;
  await user.save();

  if (req.body.age) profile.age = req.body.age;
  if (req.body.dateOfBirth) profile.dateOfBirth = new Date(req.body.dateOfBirth);
  if (req.body.gender) profile.gender = req.body.gender;
  if (req.body.bloodGroup) profile.bloodGroup = req.body.bloodGroup;
  if (req.body.city) profile.city = req.body.city;
  if (typeof req.body.address === 'string') profile.address = req.body.address;
  if (typeof req.body.consentToShareContact === 'boolean') {
    profile.privacySettings.consentToShareContact = req.body.consentToShareContact;
  }
  if (typeof req.body.emergencyNotificationOptIn === 'boolean') {
    profile.privacySettings.emergencyNotificationOptIn = req.body.emergencyNotificationOptIn;
  }

  await profile.save();

  res.status(200).json({
    success: true,
    message: 'Donor profile updated successfully.',
    data: {
      user: user.toSafeObject(),
      donor: profile,
    },
  });
});

export const updateDonorAvailability = asyncHandler(async (req, res) => {
  const profile = await DonorProfile.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { availabilityStatus: req.body.availabilityStatus } },
    { new: true, runValidators: true }
  );

  if (!profile) {
    throw new ApiError(404, 'Donor profile not found');
  }

  res.status(200).json({
    success: true,
    message: `Availability updated to ${profile.availabilityStatus}.`,
    data: { donor: profile },
  });
});

export const getDonorHistory = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { donorUserId: req.user._id };

  const [donations, total, profile] = await Promise.all([
    Donation.find(filter)
      .populate('bloodBankId', 'name city address phone')
      .sort({ donationDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Donation.countDocuments(filter),
    DonorProfile.findOne({ userId: req.user._id }).select('totalDonations lastDonationDate').lean(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      donations,
      summary: {
        totalDonations: profile?.totalDonations || total,
        lastDonationDate: profile?.lastDonationDate || null,
      },
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const getDonorIncomingRequests = asyncHandler(async (req, res) => {
  const profile = await DonorProfile.findOne({ userId: req.user._id }).lean();
  if (!profile) throw new ApiError(404, 'Donor profile not found');

  const requests = await BloodRequest.find({
    'donorResponses.donorUserId': req.user._id,
  })
    .select(
      'requestCode requesterRole patientName bloodGroup componentType requiredUnits hospitalName city requiredDate urgencyLevel isEmergency status donorResponses createdAt'
    )
    .sort({ createdAt: -1 })
    .lean();

  const reqIds = requests.map((r) => r._id);
  const trackingSessions = reqIds.length
    ? await TrackingSession.find({
        request_id: { $in: reqIds },
        donor_id: req.user._id,
      })
        .select('request_id status sharing last_update_at eta_minutes distance_meters')
        .lean()
    : [];
  const trackingMap = new Map(trackingSessions.map((ts) => [String(ts.request_id), ts]));

  const formatted = requests.map((r) => {
    const myResponse = r.donorResponses.find(
      (dr) => String(dr.donorUserId) === String(req.user._id)
    );
    const tracking = trackingMap.get(String(r._id));
    return {
      _id: r._id,
      requestCode: r.requestCode,
      requesterRole: r.requesterRole,
      patientFirstName: String(r.patientName || '').trim().split(/\s+/)[0] || 'Patient',
      bloodGroup: r.bloodGroup,
      componentType: r.componentType,
      requiredUnits: r.requiredUnits,
      hospitalName: r.hospitalName,
      city: r.city,
      requiredDate: r.requiredDate,
      urgencyLevel: r.urgencyLevel,
      isEmergency: r.isEmergency,
      requestStatus: r.status,
      myResponse: myResponse?.status || 'notified',
      respondedAt: myResponse?.respondedAt || null,
      createdAt: r.createdAt,
      trackingSession: tracking
        ? {
            status: tracking.status,
            sharing: Boolean(tracking.sharing),
            last_update_at: tracking.last_update_at || null,
            eta_minutes: tracking.eta_minutes ?? null,
            distance_meters: tracking.distance_meters ?? null,
          }
        : null,
    };
  });

  res.status(200).json({
    success: true,
    data: { requests: formatted },
  });
});

export const respondToBloodRequest = asyncHandler(async (req, res) => {
  const bloodRequest = await BloodRequest.findById(req.params.requestId);
  if (!bloodRequest) {
    throw new ApiError(404, 'Blood request not found');
  }

  if (['Fulfilled', 'Rejected', 'Cancelled'].includes(bloodRequest.status)) {
    throw new ApiError(400, `Cannot respond to a request that is ${bloodRequest.status}`);
  }

  const entry = bloodRequest.donorResponses.find(
    (dr) => String(dr.donorUserId) === String(req.user._id)
  );

  if (!entry) {
    throw new ApiError(403, 'You were not matched to this blood request');
  }

  const isAccepted = req.body.response === 'accepted';
  const wasAlreadyAccepted = entry.status === 'accepted';
  const donorFirstName = String(req.user.fullName || 'Donor').trim().split(/\s+/)[0];

  let trackingSession = null;
  let hadExistingSession = false;
  if (isAccepted) {
    hadExistingSession = Boolean(
      await TrackingSession.exists({
        request_id: bloodRequest._id,
        donor_id: req.user._id,
      })
    );
    trackingSession = await startOrUpdateSessionOnDonorAccept({
      bloodRequest,
      donorUser: req.user,
      shareContactWithRequester: Boolean(req.body.shareContactWithRequester),
      shareLocation: Boolean(req.body.shareLocation),
      locationPermissionStatus: req.body.locationPermissionStatus,
    });
  }

  entry.status = req.body.response;
  entry.shareContactWithRequester = Boolean(req.body.shareContactWithRequester);
  entry.note = req.body.note;
  entry.respondedAt = new Date();

  await bloodRequest.save();

  await Notification.updateMany(
    {
      $or: [{ recipientUserId: req.user._id }, { user_id: req.user._id }],
      $and: [{ $or: [{ relatedId: bloodRequest._id }, { request_id: bloodRequest._id }] }],
      type: { $in: ['NEW_REQUEST', 'matching_request'] },
      action_status: 'pending',
    },
    {
      $set: {
        action_status: req.body.response,
        isRead: true,
        is_read: true,
        readAt: new Date(),
      },
    }
  );

  const contactSnippet =
    isAccepted && entry.shareContactWithRequester
      ? ` Donor contact: ${donorFirstName}${req.user.phone ? ` (${req.user.phone})` : ''}.`
      : isAccepted
        ? ` Please coordinate screening through ${bloodRequest.hospitalName}.`
        : '';

  if (!isAccepted || !wasAlreadyAccepted || !hadExistingSession) {
    await createNotification({
      recipientUserId: bloodRequest.requesterUserId,
      type: 'donor_response',
      title: `Donor ${req.body.response} request ${bloodRequest.requestCode}`,
      message: isAccepted
        ? `A compatible donor (${donorFirstName}) has accepted to help with request ${bloodRequest.requestCode}.${contactSnippet}`
        : `A matched donor declined request ${bloodRequest.requestCode}.`,
      relatedModel: 'BloodRequest',
      relatedId: bloodRequest._id,
      priority: isAccepted ? 'high' : 'low',
      queueSms: isAccepted,
      smsPhone: isAccepted ? bloodRequest.contactPhone : '',
      recipientRole: bloodRequest.requesterRole || 'patient',
      sentByUserId: req.user._id,
    });
  }

  res.status(200).json({
    success: true,
    message: `Request ${req.body.response} successfully.`,
    data: { response: entry, trackingSession },
  });
});
