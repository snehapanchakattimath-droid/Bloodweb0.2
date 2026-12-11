import mongoose from 'mongoose';

export const AUDIT_EVENTS = [
  'session_start',
  'permission_choice',
  'sharing_stop',
  'status_change',
  'session_end',
];

const trackingAuditSchema = new mongoose.Schema(
  {
    session_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TrackingSession',
      required: true,
      index: true,
    },
    request_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      required: true,
      index: true,
    },
    actor_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actor_role: {
      type: String,
      required: true,
      trim: true,
    },
    event: {
      type: String,
      enum: AUDIT_EVENTS,
      required: true,
      index: true,
    },
    permission_choice: {
      type: String,
      enum: ['shared', 'declined', 'revoked', 'browser_denied', null],
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'tracking_audits',
  }
);

export const TrackingAudit = mongoose.model('TrackingAudit', trackingAuditSchema);
