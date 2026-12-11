import mongoose from 'mongoose';

export const TRACKING_STATUSES = [
  'accepted',
  'on_the_way',
  'arrived',
  'completed',
  'cancelled',
];

export const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      validate: {
        validator(coords) {
          if (!coords || coords.length === 0) return true;
          return (
            coords.length === 2 &&
            Number.isFinite(coords[0]) &&
            Number.isFinite(coords[1]) &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90
          );
        },
        message: 'GeoJSON Point coordinates must be [longitude, latitude] within valid bounds.',
      },
    },
  },
  { _id: false }
);

const trackingSessionSchema = new mongoose.Schema(
  {
    request_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      required: true,
      index: true,
    },
    donor_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    hospital_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      default: null,
      index: true,
    },
    hospital_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    hospital_location: {
      type: geoPointSchema,
      required: true,
    },
    status: {
      type: String,
      enum: TRACKING_STATUSES,
      default: 'accepted',
      index: true,
    },
    sharing: {
      type: Boolean,
      default: false,
      index: true,
    },
    donor_consented_phone: {
      type: Boolean,
      default: false,
    },
    last_location: {
      type: geoPointSchema,
      default: undefined,
    },
    last_update_at: {
      type: Date,
      default: null,
    },
    eta_minutes: {
      type: Number,
      default: null,
    },
    distance_meters: {
      type: Number,
      default: null,
    },
    nearby_alert_sent: {
      type: Boolean,
      default: false,
    },
    arrived_alert_sent: {
      type: Boolean,
      default: false,
    },
    started_at: {
      type: Date,
      default: Date.now,
    },
    accepted_at: {
      type: Date,
      default: Date.now,
    },
    on_the_way_at: {
      type: Date,
      default: null,
    },
    arrived_at: {
      type: Date,
      default: null,
    },
    ended_at: {
      type: Date,
      default: null,
    },
    expires_at: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + THREE_HOURS_MS),
    },
  },
  {
    timestamps: true,
    collection: 'tracking_sessions',
  }
);

trackingSessionSchema.index({ request_id: 1, donor_id: 1 }, { unique: true });
trackingSessionSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export const TrackingSession = mongoose.model('TrackingSession', trackingSessionSchema);
