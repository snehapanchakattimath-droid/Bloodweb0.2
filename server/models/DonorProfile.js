import mongoose from 'mongoose';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const donorProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    dateOfBirth: {
      type: Date,
    },
    age: {
      type: Number,
      min: 18,
      max: 65,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      required: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
      index: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
    },
    address: {
      type: String,
      trim: true,
      maxlength: 250,
    },
    availabilityStatus: {
      type: String,
      enum: ['available', 'unavailable', 'recently_donated'],
      default: 'available',
      index: true,
    },
    medicalEligibility: {
      screeningStatus: {
        type: String,
        enum: ['pending_screening', 'eligible', 'temporarily_deferred', 'ineligible'],
        default: 'pending_screening',
        index: true,
      },
      screenedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
      lastScreenedAt: {
        type: Date,
      },
      screeningNotes: {
        type: String,
        trim: true,
        maxlength: 500,
      },
      disclaimerAccepted: {
        type: Boolean,
        default: true,
      },
    },
    privacySettings: {
      consentToShareContact: {
        type: Boolean,
        default: false,
      },
      emergencyNotificationOptIn: {
        type: Boolean,
        default: true,
      },
    },
    lastDonationDate: {
      type: Date,
    },
    totalDonations: {
      type: Number,
      default: 0,
      min: 0,
    },
    documentPath: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

donorProfileSchema.index({ bloodGroup: 1, city: 1, availabilityStatus: 1 });
donorProfileSchema.index({ location: '2dsphere' }, { sparse: true });

donorProfileSchema.virtual('computedAge').get(function computedAge() {
  if (this.dateOfBirth) {
    const diff = Date.now() - this.dateOfBirth.getTime();
    return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
  }
  return this.age || null;
});

donorProfileSchema.set('toJSON', { virtuals: true });
donorProfileSchema.set('toObject', { virtuals: true });

export const DonorProfile = mongoose.model('DonorProfile', donorProfileSchema);
