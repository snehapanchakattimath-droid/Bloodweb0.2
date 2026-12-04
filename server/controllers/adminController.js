import { BloodBank } from '../models/BloodBank.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { Donation } from '../models/Donation.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { User } from '../models/User.js';
import { getAdminDashboardStats, getAdminReports } from '../services/adminReportService.js';
import { createNotification } from '../services/notificationService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await getAdminDashboardStats();
  res.status(200).json({ success: true, data });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ fullName: rx }, { email: rx }, { city: rx }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      users,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id) && req.body.status === 'suspended') {
    throw new ApiError(400, 'You cannot suspend your own administrator account.');
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: req.body },
    { new: true, runValidators: true }
  );

  if (!user) throw new ApiError(404, 'User not found');

  if (typeof req.body.isVerified === 'boolean' || req.body.status) {
    await createNotification({
      recipientUserId: user._id,
      type: 'account_verification',
      title: 'Account Status Updated',
      message: `Your account status is now ${user.status}${user.isVerified ? ' (Verified)' : ''}.`,
      relatedModel: 'User',
      relatedId: user._id,
    });
  }

  res.status(200).json({
    success: true,
    message: 'User account updated.',
    data: { user: user.toSafeObject() },
  });
});

export const listAdminDonors = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.bloodGroup) filter.bloodGroup = req.query.bloodGroup;
  if (req.query.screeningStatus) {
    filter['medicalEligibility.screeningStatus'] = req.query.screeningStatus;
  }
  if (req.query.availabilityStatus) filter.availabilityStatus = req.query.availabilityStatus;
  if (req.query.city) {
    filter.city = new RegExp(req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const [donors, total] = await Promise.all([
    DonorProfile.find(filter)
      .populate('userId', 'fullName email phone city status isVerified')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    DonorProfile.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      donors,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const updateDonorEligibility = asyncHandler(async (req, res) => {
  const donor = await DonorProfile.findById(req.params.id);
  if (!donor) throw new ApiError(404, 'Donor profile not found');

  donor.medicalEligibility.screeningStatus = req.body.screeningStatus;
  donor.medicalEligibility.screenedBy = req.user._id;
  donor.medicalEligibility.lastScreenedAt = new Date();
  if (req.body.screeningNotes !== undefined) {
    donor.medicalEligibility.screeningNotes = req.body.screeningNotes;
  }
  if (req.body.availabilityStatus) {
    donor.availabilityStatus = req.body.availabilityStatus;
  }

  await donor.save();

  await createNotification({
    recipientUserId: donor.userId,
    type: 'account_verification',
    title: 'Donor Screening Status Updated',
    message: `Your medical screening status has been updated to: ${req.body.screeningStatus.replace(/_/g, ' ')}.`,
    relatedModel: 'DonorProfile',
    relatedId: donor._id,
  });

  res.status(200).json({
    success: true,
    message: 'Donor eligibility updated.',
    data: { donor },
  });
});

export const recordDonation = asyncHandler(async (req, res) => {
  const donor = await DonorProfile.findById(req.body.donorProfileId);
  if (!donor) throw new ApiError(404, 'Donor profile not found');

  const bank = await BloodBank.findById(req.body.bloodBankId);
  if (!bank) throw new ApiError(404, 'Blood bank not found');

  const donationDate = req.body.donationDate ? new Date(req.body.donationDate) : new Date();

  const donation = await Donation.create({
    donorProfileId: donor._id,
    donorUserId: donor.userId,
    bloodBankId: bank._id,
    bloodRequestId: req.body.bloodRequestId || undefined,
    bloodGroup: donor.bloodGroup,
    componentType: req.body.componentType,
    unitsDonated: req.body.unitsDonated,
    donationDate,
    screeningPassed: true,
    status: 'completed',
    notes: req.body.notes,
    recordedBy: req.user._id,
  });

  donor.totalDonations = (donor.totalDonations || 0) + 1;
  donor.lastDonationDate = donationDate;
  donor.availabilityStatus = 'recently_donated';
  donor.medicalEligibility.screeningStatus = 'eligible';
  donor.medicalEligibility.lastScreenedAt = donationDate;
  await donor.save();

  res.status(201).json({
    success: true,
    message: 'Donation recorded successfully.',
    data: { donation },
  });
});

export const listAdminHospitals = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.verificationStatus) filter.verificationStatus = req.query.verificationStatus;
  if (req.query.city) {
    filter.city = new RegExp(req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const [hospitals, total] = await Promise.all([
    Hospital.find(filter)
      .populate('userId', 'fullName email status isVerified')
      .populate('linkedBloodBankId', 'name city isVerified')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Hospital.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      hospitals,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const verifyHospital = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findById(req.params.id);
  if (!hospital) throw new ApiError(404, 'Hospital not found');

  hospital.verificationStatus = req.body.verificationStatus;
  hospital.verificationNotes = req.body.verificationNotes;
  hospital.verifiedBy = req.user._id;
  hospital.verifiedAt = new Date();
  if (req.body.linkedBloodBankId) {
    hospital.linkedBloodBankId = req.body.linkedBloodBankId;
  }
  await hospital.save();

  await User.findByIdAndUpdate(hospital.userId, {
    $set: { isVerified: req.body.verificationStatus === 'verified' },
  });

  await createNotification({
    recipientUserId: hospital.userId,
    type: 'account_verification',
    title: `Hospital Verification: ${req.body.verificationStatus.toUpperCase()}`,
    message:
      req.body.verificationStatus === 'verified'
        ? `${hospital.hospitalName} has been verified. Institutional blood requests are now enabled.`
        : `Hospital verification status updated to ${req.body.verificationStatus}. ${req.body.verificationNotes || ''}`,
    relatedModel: 'Hospital',
    relatedId: hospital._id,
    priority: 'high',
  });

  res.status(200).json({
    success: true,
    message: `Hospital ${req.body.verificationStatus}.`,
    data: { hospital },
  });
});

export const getReports = asyncHandler(async (req, res) => {
  const reports = await getAdminReports({
    city: req.query.city,
    bloodGroup: req.query.bloodGroup,
  });

  res.status(200).json({
    success: true,
    data: reports,
  });
});

export const listContactMessages = asyncHandler(async (req, res) => {
  const messages = await ContactMessage.find().sort({ createdAt: -1 }).limit(50).lean();
  res.status(200).json({
    success: true,
    data: { messages },
  });
});
