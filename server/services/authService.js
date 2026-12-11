import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { getCityFallbackCoordinates, isValidCoordinates } from '../utils/geo.js';
import { signToken } from '../utils/jwt.js';
import { createBulkNotifications, createNotification } from './notificationService.js';

const SALT_ROUNDS = 12;

export async function registerUser(data, uploadedFilePath = null) {
  const existingUser = await User.findOne({ email: data.email });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  if (data.role === 'hospital') {
    const existingReg = await Hospital.findOne({
      registrationNumber: data.registrationNumber,
    });
    if (existingReg) {
      throw new ApiError(409, 'A hospital with this registration number already exists.');
    }
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  const user = await User.create({
    fullName: data.fullName,
    email: data.email,
    passwordHash,
    role: data.role,
    phone: data.phone,
    city: data.city,
    status: 'active',
    isVerified: data.role === 'hospital' ? false : true,
  });

  if (data.role === 'donor') {
    const hasCoords =
      data.lat !== undefined &&
      data.lng !== undefined &&
      isValidCoordinates(Number(data.lat), Number(data.lng));
    await DonorProfile.create({
      userId: user._id,
      age: data.age,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      city: data.city,
      location: {
        type: 'Point',
        coordinates: hasCoords
          ? [Number(data.lng), Number(data.lat)]
          : getCityFallbackCoordinates(data.city),
      },
      address: data.address,
      availabilityStatus: 'available',
      medicalEligibility: {
        screeningStatus: 'pending_screening',
        disclaimerAccepted: data.disclaimerAccepted ?? true,
      },
      privacySettings: {
        consentToShareContact: Boolean(data.consentToShareContact),
        emergencyNotificationOptIn: true,
      },
      documentPath: uploadedFilePath || undefined,
    });
  } else if (data.role === 'patient') {
    await PatientProfile.create({
      userId: user._id,
      bloodGroup: data.bloodGroup,
      gender: data.gender,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      city: data.city,
      address: data.address,
    });
  } else if (data.role === 'hospital') {
    const hospital = await Hospital.create({
      userId: user._id,
      hospitalName: data.hospitalName,
      registrationNumber: data.registrationNumber,
      email: data.email,
      phone: data.phone,
      city: data.city,
      address: data.address,
      hospitalType: data.hospitalType || 'private',
      verificationStatus: 'pending',
      licenseDocumentPath: uploadedFilePath || undefined,
    });

    const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
    await createBulkNotifications(
      admins.map((a) => ({
        recipientUserId: a._id,
        type: 'account_verification',
        title: 'New Hospital Verification Pending',
        message: `${hospital.hospitalName} (${hospital.city}) registered and requires admin verification.`,
        relatedModel: 'Hospital',
        relatedId: hospital._id,
        priority: 'high',
      }))
    );
  }

  await createNotification({
    recipientUserId: user._id,
    type: 'system',
    title: 'Welcome to Bloodweb',
    message:
      user.role === 'hospital'
        ? 'Your hospital account has been created and is awaiting admin verification.'
        : user.role === 'donor'
          ? 'Thank you for registering as a donor. Please note that qualified blood bank screening is required before donating.'
          : 'Your Bloodweb account is ready. You can search verified blood banks and submit requests anytime.',
    relatedModel: 'User',
    relatedId: user._id,
  });

  const token = signToken({ userId: user._id, role: user.role });
  return { user: user.toSafeObject(), token };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.status === 'suspended') {
    throw new ApiError(403, 'Your account is suspended. Contact an administrator.');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken({ userId: user._id, role: user.role });
  return { user: user.toSafeObject(), token };
}

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email });
  if (!user) {
    // Do not leak email existence
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  await user.save();

  return {
    sent: true,
    // Exposed only in non-production environments for local/automated testing when no SMTP provider is configured
    ...(process.env.NODE_ENV !== 'production' ? { resetToken: rawToken } : {}),
  };
}

export async function resetPassword({ token, password }) {
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpires');

  if (!user) {
    throw new ApiError(400, 'Password reset token is invalid or has expired.');
  }

  user.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  return { reset: true };
}
