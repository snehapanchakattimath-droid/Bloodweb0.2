import mongoose from 'mongoose';

const smsLogSchema = new mongoose.Schema(
  {
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    recipientRole: {
      type: String,
      enum: ['patient', 'donor', 'hospital', 'admin'],
      default: 'patient',
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    relatedRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
    },
    sentByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    provider: {
      type: String,
      enum: ['twilio', 'simulated'],
      default: 'simulated',
    },
    status: {
      type: String,
      enum: ['sent', 'queued', 'failed'],
      default: 'queued',
    },
    providerSid: {
      type: String,
      trim: true,
    },
    errorMessage: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

smsLogSchema.index({ relatedRequestId: 1, createdAt: -1 });
smsLogSchema.index({ recipientUserId: 1, createdAt: -1 });

export const SmsLog = mongoose.model('SmsLog', smsLogSchema);
