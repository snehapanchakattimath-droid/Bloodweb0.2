import mongoose from 'mongoose';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const donationSchema = new mongoose.Schema(
  {
    donorProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DonorProfile',
      required: true,
      index: true,
    },
    donorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    bloodBankId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodBank',
      required: true,
    },
    bloodRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    componentType: {
      type: String,
      enum: BLOOD_COMPONENTS,
      default: 'Whole Blood',
    },
    unitsDonated: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    donationDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    screeningPassed: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'deferred', 'cancelled'],
      default: 'completed',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 400,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

donationSchema.index({ donorUserId: 1, donationDate: -1 });

export const Donation = mongoose.model('Donation', donationSchema);
