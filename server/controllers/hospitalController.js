import { BloodRequest } from '../models/BloodRequest.js';
import { Hospital } from '../models/Hospital.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { createBulkNotifications } from '../services/notificationService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const registerHospitalProfile = asyncHandler(async (req, res) => {
  const existing = await Hospital.findOne({ userId: req.user._id });
  if (existing) {
    throw new ApiError(409, 'Hospital profile already exists for this account.');
  }

  const dupReg = await Hospital.findOne({ registrationNumber: req.body.registrationNumber });
  if (dupReg) {
    throw new ApiError(409, 'Registration number is already associated with another hospital.');
  }

  const uploadedPath = req.file ? `/uploads/${req.file.filename}` : undefined;

  const hospital = await Hospital.create({
    userId: req.user._id,
    ...req.body,
    verificationStatus: 'pending',
    licenseDocumentPath: uploadedPath,
  });

  const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
  await createBulkNotifications(
    admins.map((a) => ({
      recipientUserId: a._id,
      type: 'account_verification',
      title: 'Hospital Verification Request',
      message: `${hospital.hospitalName} (${hospital.city}) submitted registration for verification.`,
      relatedModel: 'Hospital',
      relatedId: hospital._id,
      priority: 'high',
    }))
  );

  res.status(201).json({
    success: true,
    message: 'Hospital registration submitted for admin verification.',
    data: { hospital },
  });
});

export const getHospitalProfile = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ userId: req.user._id }).populate(
    'linkedBloodBankId',
    'name city licenseNumber isVerified isActive'
  );
  if (!hospital) {
    throw new ApiError(404, 'Hospital profile not found');
  }

  res.status(200).json({
    success: true,
    data: { hospital },
  });
});

export const updateHospitalProfile = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ userId: req.user._id });
  if (!hospital) {
    throw new ApiError(404, 'Hospital profile not found');
  }

  const fields = ['hospitalName', 'email', 'phone', 'city', 'address', 'hospitalType'];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      hospital[field] = req.body[field];
    }
  }
  if (req.file) {
    hospital.licenseDocumentPath = `/uploads/${req.file.filename}`;
  }

  await hospital.save();

  res.status(200).json({
    success: true,
    message: 'Hospital profile updated.',
    data: { hospital },
  });
});

export const addHospitalStaff = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ userId: req.user._id });
  if (!hospital) throw new ApiError(404, 'Hospital profile not found');

  const duplicate = hospital.authorizedStaff.some(
    (s) => s.email.toLowerCase() === req.body.email.toLowerCase()
  );
  if (duplicate) {
    throw new ApiError(409, 'A staff member with this email is already listed.');
  }

  hospital.authorizedStaff.push({
    ...req.body,
    isActive: true,
    addedAt: new Date(),
  });
  await hospital.save();

  res.status(201).json({
    success: true,
    message: 'Authorized staff member added.',
    data: { authorizedStaff: hospital.authorizedStaff },
  });
});

export const toggleHospitalStaffStatus = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ userId: req.user._id });
  if (!hospital) throw new ApiError(404, 'Hospital profile not found');

  const staff = hospital.authorizedStaff.id(req.params.staffId);
  if (!staff) throw new ApiError(404, 'Staff member not found');

  staff.isActive = !staff.isActive;
  await hospital.save();

  res.status(200).json({
    success: true,
    message: `Staff member ${staff.isActive ? 'activated' : 'deactivated'}.`,
    data: { authorizedStaff: hospital.authorizedStaff },
  });
});

export const removeHospitalStaff = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ userId: req.user._id });
  if (!hospital) throw new ApiError(404, 'Hospital profile not found');

  const staff = hospital.authorizedStaff.id(req.params.staffId);
  if (!staff) throw new ApiError(404, 'Staff member not found');

  staff.deleteOne();
  await hospital.save();

  res.status(200).json({
    success: true,
    message: 'Staff member removed.',
    data: { authorizedStaff: hospital.authorizedStaff },
  });
});

export const getHospitalOverview = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ userId: req.user._id }).populate(
    'linkedBloodBankId',
    'name city isVerified'
  );
  if (!hospital) throw new ApiError(404, 'Hospital profile not found');

  const requestFilter = {
    $or: [
      { requesterUserId: req.user._id },
      { hospitalId: hospital._id },
      ...(hospital.linkedBloodBankId
        ? [
            { assignedBloodBankId: hospital.linkedBloodBankId._id },
            { matchedBloodBankIds: hospital.linkedBloodBankId._id },
          ]
        : []),
    ],
  };

  const [totalRequests, pendingRequests, fulfilledRequests, emergencyRequests, unreadNotifications, recentRequests] =
    await Promise.all([
      BloodRequest.countDocuments(requestFilter),
      BloodRequest.countDocuments({
        ...requestFilter,
        status: { $in: ['Pending', 'Under Review', 'Approved', 'Processing'] },
      }),
      BloodRequest.countDocuments({ ...requestFilter, status: 'Fulfilled' }),
      BloodRequest.countDocuments({ ...requestFilter, isEmergency: true }),
      Notification.countDocuments({ recipientUserId: req.user._id, isRead: false }),
      BloodRequest.find(requestFilter)
        .sort({ createdAt: -1 })
        .limit(6)
        .select('requestCode patientName bloodGroup componentType requiredUnits urgencyLevel status createdAt')
        .lean(),
    ]);

  res.status(200).json({
    success: true,
    data: {
      hospital,
      stats: {
        totalRequests,
        pendingRequests,
        fulfilledRequests,
        emergencyRequests,
        activeStaffCount: hospital.authorizedStaff.filter((s) => s.isActive).length,
        unreadNotifications,
      },
      recentRequests,
    },
  });
});
