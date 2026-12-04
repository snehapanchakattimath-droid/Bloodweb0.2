import { BloodRequest } from '../models/BloodRequest.js';
import { Notification } from '../models/Notification.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getPatientProfile = asyncHandler(async (req, res) => {
  let profile = await PatientProfile.findOne({ userId: req.user._id });
  if (!profile) {
    profile = await PatientProfile.create({
      userId: req.user._id,
      city: req.user.city,
    });
  }

  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeObject(),
      profile,
    },
  });
});

export const updatePatientProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw new ApiError(404, 'User not found');

  if (req.body.fullName) user.fullName = req.body.fullName;
  if (req.body.phone) user.phone = req.body.phone;
  if (req.body.city) user.city = req.body.city;
  await user.save();

  let profile = await PatientProfile.findOne({ userId: req.user._id });
  if (!profile) {
    profile = new PatientProfile({ userId: req.user._id });
  }

  if (req.body.dateOfBirth) profile.dateOfBirth = new Date(req.body.dateOfBirth);
  if (req.body.gender) profile.gender = req.body.gender;
  if (req.body.bloodGroup) profile.bloodGroup = req.body.bloodGroup;
  if (req.body.city) profile.city = req.body.city;
  if (typeof req.body.address === 'string') profile.address = req.body.address;
  if (typeof req.body.emergencyContactName === 'string') {
    profile.emergencyContactName = req.body.emergencyContactName;
  }
  if (typeof req.body.emergencyContactPhone === 'string') {
    profile.emergencyContactPhone = req.body.emergencyContactPhone;
  }
  if (typeof req.body.medicalNotes === 'string') profile.medicalNotes = req.body.medicalNotes;

  await profile.save();

  res.status(200).json({
    success: true,
    message: 'Patient profile updated successfully.',
    data: {
      user: user.toSafeObject(),
      profile,
    },
  });
});

export const getPatientOverview = asyncHandler(async (req, res) => {
  const [totalRequests, activeRequests, fulfilledRequests, emergencyRequests, unreadNotifications, recentRequests] =
    await Promise.all([
      BloodRequest.countDocuments({ requesterUserId: req.user._id }),
      BloodRequest.countDocuments({
        requesterUserId: req.user._id,
        status: { $in: ['Pending', 'Under Review', 'Approved', 'Processing'] },
      }),
      BloodRequest.countDocuments({ requesterUserId: req.user._id, status: 'Fulfilled' }),
      BloodRequest.countDocuments({ requesterUserId: req.user._id, isEmergency: true }),
      Notification.countDocuments({ recipientUserId: req.user._id, isRead: false }),
      BloodRequest.find({ requesterUserId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('requestCode patientName bloodGroup componentType requiredUnits hospitalName city urgencyLevel status createdAt')
        .lean(),
    ]);

  res.status(200).json({
    success: true,
    data: {
      stats: {
        totalRequests,
        activeRequests,
        fulfilledRequests,
        emergencyRequests,
        unreadNotifications,
      },
      recentRequests,
    },
  });
});
