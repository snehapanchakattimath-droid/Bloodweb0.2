import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'matching_request',
        'request_approved',
        'request_rejected',
        'request_status',
        'donor_response',
        'shortage_alert',
        'account_verification',
        'system',
      ],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    relatedModel: {
      type: String,
      enum: ['BloodRequest', 'BloodInventory', 'Hospital', 'DonorProfile', 'User', 'None'],
      default: 'None',
    },
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
    },
    deliveryChannels: {
      inApp: { type: Boolean, default: true },
      emailQueued: { type: Boolean, default: false },
      smsQueued: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
