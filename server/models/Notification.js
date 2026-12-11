import mongoose from 'mongoose';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const notificationSchema = new mongoose.Schema(
  {
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    type: {
      type: String,
      enum: [
        'NEW_REQUEST',
        'DONOR_OFFER',
        'REQUEST_FULFILLED',
        'matching_request',
        'request_approved',
        'request_rejected',
        'request_status',
        'donor_response',
        'shortage_alert',
        'account_verification',
        'system',
        'TRACKING_STARTED',
        'DONOR_NEARBY',
        'DONOR_ARRIVED',
      ],
      required: true,
      index: true,
    },
    request_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      index: true,
    },
    from_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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
    urgency: {
      type: String,
      enum: ['normal', 'urgent', 'critical'],
      default: 'normal',
      index: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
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
    is_read: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
    },
    action_status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', null],
      default: null,
      index: true,
    },
    expires_at: {
      type: Date,
      default: () => new Date(Date.now() + THIRTY_DAYS_MS),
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

notificationSchema.pre('validate', function syncLegacyFields(next) {
  if (!this.recipientUserId && this.user_id) {
    this.recipientUserId = this.user_id;
  } else if (!this.user_id && this.recipientUserId) {
    this.user_id = this.recipientUserId;
  }

  if (!this.relatedId && this.request_id) {
    this.relatedId = this.request_id;
    if (this.relatedModel === 'None') this.relatedModel = 'BloodRequest';
  } else if (!this.request_id && this.relatedId && this.relatedModel === 'BloodRequest') {
    this.request_id = this.relatedId;
  }

  const readFlag = Boolean(this.isRead || this.is_read);
  this.isRead = readFlag;
  this.is_read = readFlag;

  next();
});

notificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ user_id: 1, is_read: 1, createdAt: -1 });
notificationSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export const Notification = mongoose.model('Notification', notificationSchema);
