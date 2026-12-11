import mongoose from 'mongoose';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const REQUEST_STATUSES = [
  'Pending',
  'Under Review',
  'Approved',
  'Processing',
  'Fulfilled',
  'Rejected',
  'Cancelled',
];

export const URGENCY_LEVELS = ['Normal', 'Urgent', 'Critical'];

const donorResponseSchema = new mongoose.Schema(
  {
    donorProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DonorProfile',
      required: true,
    },
    donorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['notified', 'accepted', 'declined'],
      default: 'notified',
    },
    shareContactWithRequester: {
      type: Boolean,
      default: false,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    respondedAt: {
      type: Date,
    },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    note: {
      type: String,
      trim: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const bloodRequestSchema = new mongoose.Schema(
  {
    requestCode: {
      type: String,
      unique: true,
      required: true,
    },
    requesterUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requesterRole: {
      type: String,
      enum: ['patient', 'hospital'],
      required: true,
    },
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
    },
    assignedBloodBankId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodBank',
    },
    patientName: {
      type: String,
      required: true,
      trim: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
      index: true,
    },
    componentType: {
      type: String,
      enum: BLOOD_COMPONENTS,
      required: true,
    },
    requiredUnits: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
    },
    fulfilledUnits: {
      type: Number,
      default: 0,
      min: 0,
    },
    hospitalName: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    hospitalLocation: {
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
    requiredDate: {
      type: Date,
      required: true,
    },
    urgencyLevel: {
      type: String,
      enum: URGENCY_LEVELS,
      default: 'Normal',
      index: true,
    },
    isEmergency: {
      type: Boolean,
      default: false,
      index: true,
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
    },
    contactEmail: {
      type: String,
      trim: true,
    },
    additionalNotes: {
      type: String,
      trim: true,
      maxlength: 600,
    },
    prescriptionDocumentPath: {
      type: String,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'Pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    matchedBloodBankIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'BloodBank',
      },
    ],
    donorResponses: [donorResponseSchema],
    statusHistory: [statusHistorySchema],
  },
  {
    timestamps: true,
  }
);

bloodRequestSchema.index({ status: 1, urgencyLevel: 1, createdAt: -1 });
bloodRequestSchema.index({ bloodGroup: 1, city: 1, status: 1 });

export const BloodRequest = mongoose.model('BloodRequest', bloodRequestSchema);
