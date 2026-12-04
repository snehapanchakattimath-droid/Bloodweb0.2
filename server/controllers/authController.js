import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getCookieOptions } from '../utils/jwt.js';
import {
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
} from '../services/authService.js';

export const register = asyncHandler(async (req, res) => {
  const uploadedPath = req.file ? `/uploads/${req.file.filename}` : null;
  const { user, token } = await registerUser(req.body, uploadedPath);

  res.cookie(env.cookieName, token, getCookieOptions());
  res.status(201).json({
    success: true,
    message: 'Registration successful.',
    data: { user, token },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser(req.body);

  res.cookie(env.cookieName, token, getCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: { user, token },
  });
});

export const logout = asyncHandler(async (req, res) => {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  let profile = null;
  if (req.user.role === 'donor') {
    profile = await DonorProfile.findOne({ userId: req.user._id }).lean();
  } else if (req.user.role === 'patient') {
    profile = await PatientProfile.findOne({ userId: req.user._id }).lean();
  } else if (req.user.role === 'hospital') {
    profile = await Hospital.findOne({ userId: req.user._id }).lean();
  }

  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeObject(),
      profile,
    },
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw new ApiError(404, 'User not found');

  if (req.body.fullName) user.fullName = req.body.fullName;
  if (req.body.phone) user.phone = req.body.phone;
  if (req.body.city) user.city = req.body.city;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Account profile updated.',
    data: { user: user.toSafeObject() },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await requestPasswordReset(req.body.email);
  res.status(200).json({
    success: true,
    message: 'If an account with that email exists, password reset instructions have been generated.',
    data: result,
  });
});

export const resetPasswordHandler = asyncHandler(async (req, res) => {
  await resetPassword(req.body);
  res.status(200).json({
    success: true,
    message: 'Password has been reset successfully. You can now log in.',
  });
});
