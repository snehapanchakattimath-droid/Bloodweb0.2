import mongoose from 'mongoose';
import { BloodRequest } from '../models/BloodRequest.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { Notification } from '../models/Notification.js';
import { THREE_HOURS_MS, TrackingSession } from '../models/TrackingSession.js';
import { TrackingAudit } from '../models/TrackingAudit.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import {
  calculateFallbackEtaMinutes,
  haversineMeters,
  isValidCoordinates,
  resolveHospitalLocation,
} from '../utils/geo.js';
import { alert } from './notificationService.js';
import { emitTrackingUpdate } from './trackingSocket.js';

const RATE_LIMIT_MS = 5000;
const NEARBY_THRESHOLD_METERS = 1000;
const ARRIVAL_THRESHOLD_METERS = 100;
const MAX_PLAUSIBLE_SPEED_KMH = 250;

export function assertValidObjectId(id, label = 'ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

function getFirstName(fullName) {
  const cleaned = String(fullName || '').trim();
  if (!cleaned) return 'Donor';
  return cleaned.split(/\s+/)[0];
}

async function getAuthorizedViewerContext(bloodRequest, session, user) {
  const userIdStr = String(user._id);

  if (session && String(session.donor_id) === userIdStr) {
    return { allowed: true, viewerRole: 'donor' };
  }

  if (
    (session?.patient_id && String(session.patient_id) === userIdStr) ||
    (bloodRequest.requesterRole === 'patient' && String(bloodRequest.requesterUserId) === userIdStr)
  ) {
    return { allowed: true, viewerRole: 'patient' };
  }

  if (
    (session?.hospital_user_id && String(session.hospital_user_id) === userIdStr) ||
    (bloodRequest.requesterRole === 'hospital' && String(bloodRequest.requesterUserId) === userIdStr)
  ) {
    return { allowed: true, viewerRole: 'hospital' };
  }

  if (user.role === 'hospital') {
    const hospital = await Hospital.findOne({ userId: user._id }).lean();
    if (hospital) {
      const isLinked =
        (session?.hospital_id && String(session.hospital_id) === String(hospital._id)) ||
        (bloodRequest.hospitalId && String(bloodRequest.hospitalId) === String(hospital._id)) ||
        (hospital.linkedBloodBankId &&
          (String(bloodRequest.assignedBloodBankId) === String(hospital.linkedBloodBankId) ||
            (bloodRequest.matchedBloodBankIds || []).some(
              (b) => String(b) === String(hospital.linkedBloodBankId)
            )));

      if (isLinked) {
        return { allowed: true, viewerRole: 'hospital' };
      }
    }
  }

  return { allowed: false, viewerRole: null };
}

async function resolveSessionParticipants(session, bloodRequest) {
  const [donorUser, donorProfile] = await Promise.all([
    session?.donor_id
      ? User.findById(session.donor_id).select('fullName phone').lean()
      : null,
    session?.donor_id
      ? DonorProfile.findOne({ userId: session.donor_id }).select('bloodGroup').lean()
      : null,
  ]);
  return { donorUser, donorProfile, bloodRequest };
}

export function serializeTrackingPayload({ session, bloodRequest, donorUser, donorProfile, viewerRole }) {
  const requestSummary = {
    _id: bloodRequest._id,
    requestCode: bloodRequest.requestCode,
    patientName: bloodRequest.patientName,
    bloodGroup: bloodRequest.bloodGroup,
    componentType: bloodRequest.componentType,
    requiredUnits: bloodRequest.requiredUnits,
    urgencyLevel: bloodRequest.urgencyLevel,
    hospitalName: bloodRequest.hospitalName,
    city: bloodRequest.city,
    status: bloodRequest.status,
    createdAt: bloodRequest.createdAt,
  };

  if (!session) {
    return {
      session: null,
      request: requestSummary,
      viewerRole,
    };
  }

  const isTerminal = ['completed', 'cancelled'].includes(session.status);
  const canRevealLocation =
    Boolean(session.sharing) &&
    !isTerminal &&
    Array.isArray(session.last_location?.coordinates) &&
    session.last_location.coordinates.length === 2;

  const canRevealPhone = Boolean(session.donor_consented_phone) || viewerRole === 'donor';

  return {
    viewerRole,
    request: requestSummary,
    session: {
      _id: session._id,
      request_id: session.request_id,
      status: session.status,
      sharing: Boolean(session.sharing),
      donor: {
        firstName: getFirstName(donorUser?.fullName),
        bloodGroup: donorProfile?.bloodGroup || bloodRequest.bloodGroup,
        consentedPhone: Boolean(session.donor_consented_phone),
        phone: canRevealPhone ? donorUser?.phone || null : null,
      },
      hospital: {
        name: bloodRequest.hospitalName,
        city: bloodRequest.city,
        location: session.hospital_location,
      },
      last_location: canRevealLocation ? session.last_location : null,
      last_update_at: session.last_update_at || null,
      eta_minutes: session.eta_minutes ?? null,
      distance_meters: session.distance_meters ?? null,
      started_at: session.started_at,
      accepted_at: session.accepted_at,
      on_the_way_at: session.on_the_way_at || null,
      arrived_at: session.arrived_at || null,
      ended_at: session.ended_at || null,
      expires_at: session.expires_at,
    },
  };
}

async function fetchOsrmRoute(donorLat, donorLng, hospLat, hospLng) {
  if (process.env.NODE_ENV === 'test') {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${donorLng},${donorLat};${hospLng},${hospLat}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = await res.json();
    const route = json?.routes?.[0];
    if (!route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration)) {
      return null;
    }
    return {
      distanceMeters: Math.round(route.distance),
      etaMinutes: Math.max(1, Math.round(route.duration / 60)),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function notifySessionStakeholders({ session, bloodRequest, donorUser, type, title, message, priority = 'high' }) {
  const recipients = new Set();
  if (session.patient_id) recipients.add(String(session.patient_id));
  if (session.hospital_user_id) recipients.add(String(session.hospital_user_id));
  if (bloodRequest.requesterUserId) recipients.add(String(bloodRequest.requesterUserId));
  recipients.delete(String(donorUser._id));

  await Promise.all(
    Array.from(recipients).map((recipientUserId) =>
      alert({
        recipientUserId,
        type,
        title,
        message,
        relatedModel: 'BloodRequest',
        relatedId: bloodRequest._id,
        priority,
        recipientRole:
          String(session.hospital_user_id) === recipientUserId ? 'hospital' : 'patient',
        sentByUserId: donorUser._id,
      })
    )
  );
}

async function broadcastSession(session, bloodRequest) {
  const { donorUser, donorProfile } = await resolveSessionParticipants(session, bloodRequest);
  const payload = serializeTrackingPayload({
    session,
    bloodRequest,
    donorUser,
    donorProfile,
    viewerRole: 'viewer',
  });
  emitTrackingUpdate(bloodRequest._id, payload);
  return payload;
}

export async function startOrUpdateSessionOnDonorAccept({
  bloodRequest,
  donorUser,
  shareContactWithRequester = false,
  shareLocation = false,
  locationPermissionStatus,
}) {
  const activeOther = await TrackingSession.findOne({
    request_id: bloodRequest._id,
    donor_id: { $ne: donorUser._id },
    status: { $in: ['accepted', 'on_the_way', 'arrived'] },
  });

  if (activeOther) {
    throw new ApiError(409, 'Another donor has already accepted and is active on this request.');
  }

  let hospital = null;
  if (bloodRequest.hospitalId) {
    hospital = await Hospital.findById(bloodRequest.hospitalId).lean();
  } else if (bloodRequest.hospitalName) {
    hospital = await Hospital.findOne({
      hospitalName: new RegExp(
        `^${bloodRequest.hospitalName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
        'i'
      ),
      verificationStatus: 'verified',
    }).lean();
  }

  const hospitalLocation = resolveHospitalLocation(hospital, bloodRequest);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + THREE_HOURS_MS);
  const patientId =
    bloodRequest.requesterRole === 'patient' ? bloodRequest.requesterUserId : null;
  const hospitalId = hospital?._id || bloodRequest.hospitalId || null;
  const hospitalUserId =
    hospital?.userId ||
    (bloodRequest.requesterRole === 'hospital' ? bloodRequest.requesterUserId : null);

  let session = await TrackingSession.findOne({
    request_id: bloodRequest._id,
    donor_id: donorUser._id,
  });

  if (!session) {
    session = await TrackingSession.create({
      request_id: bloodRequest._id,
      donor_id: donorUser._id,
      patient_id: patientId,
      hospital_id: hospitalId,
      hospital_user_id: hospitalUserId,
      hospital_location: hospitalLocation,
      status: 'accepted',
      sharing: Boolean(shareLocation),
      donor_consented_phone: Boolean(shareContactWithRequester),
      started_at: now,
      accepted_at: now,
      expires_at: expiresAt,
    });
  } else {
    session.patient_id = patientId;
    session.hospital_id = hospitalId;
    session.hospital_user_id = hospitalUserId;
    session.hospital_location = hospitalLocation;
    session.status = 'accepted';
    session.sharing = Boolean(shareLocation);
    session.donor_consented_phone = Boolean(shareContactWithRequester);
    session.started_at = now;
    session.accepted_at = now;
    session.ended_at = null;
    session.expires_at = expiresAt;
    if (!shareLocation) {
      session.last_location = undefined;
    }
    await session.save();
  }

  const choice = shareLocation
    ? 'shared'
    : locationPermissionStatus || 'declined';

  await TrackingAudit.create([
    {
      session_id: session._id,
      request_id: bloodRequest._id,
      actor_id: donorUser._id,
      actor_role: donorUser.role,
      event: 'session_start',
      permission_choice: choice,
      metadata: { sharing: Boolean(shareLocation) },
    },
    {
      session_id: session._id,
      request_id: bloodRequest._id,
      actor_id: donorUser._id,
      actor_role: donorUser.role,
      event: 'permission_choice',
      permission_choice: choice,
      metadata: { consentedPhone: Boolean(shareContactWithRequester) },
    },
  ]);

  if (shareLocation) {
    const donorFirst = getFirstName(donorUser.fullName);
    await notifySessionStakeholders({
      session,
      bloodRequest,
      donorUser,
      type: 'TRACKING_STARTED',
      title: `Live tracking started (${bloodRequest.requestCode})`,
      message: `${donorFirst} accepted request ${bloodRequest.requestCode} and started sharing live location.`,
      priority: 'high',
    });
  }

  await broadcastSession(session, bloodRequest);
  return session;
}

export async function getTrackingSessionForUser({ id, user }) {
  assertValidObjectId(id, 'request ID');

  let session = await TrackingSession.findOne({ request_id: id }).sort({ createdAt: -1 });
  let bloodRequest = null;

  if (session) {
    bloodRequest = await BloodRequest.findById(session.request_id).lean();
  } else {
    bloodRequest = await BloodRequest.findById(id).lean();
    if (!bloodRequest) {
      session = await TrackingSession.findById(id);
      if (session) {
        bloodRequest = await BloodRequest.findById(session.request_id).lean();
      }
    }
  }

  if (!bloodRequest) {
    throw new ApiError(404, 'Blood request or tracking session not found.');
  }

  const { allowed, viewerRole } = await getAuthorizedViewerContext(bloodRequest, session, user);
  if (!allowed) {
    throw new ApiError(403, 'You are not authorized to view this tracking session.');
  }

  const { donorUser, donorProfile } = await resolveSessionParticipants(session, bloodRequest);
  return serializeTrackingPayload({
    session,
    bloodRequest,
    donorUser,
    donorProfile,
    viewerRole,
  });
}

async function resolveSessionAndRequestByParam(id) {
  assertValidObjectId(id, 'request ID');

  let session = await TrackingSession.findOne({ request_id: id }).sort({ createdAt: -1 });
  if (!session) {
    session = await TrackingSession.findById(id);
  }
  if (!session) {
    throw new ApiError(404, 'Tracking session not found.');
  }

  const bloodRequest = await BloodRequest.findById(session.request_id);
  if (!bloodRequest) {
    throw new ApiError(404, 'Associated blood request not found.');
  }

  return { session, bloodRequest };
}

export async function updateDonorLocation({ id, user, lat, lng }) {
  if (!isValidCoordinates(lat, lng)) {
    throw new ApiError(400, 'Valid latitude and longitude coordinates are required.');
  }

  const { session, bloodRequest } = await resolveSessionAndRequestByParam(id);

  if (String(session.donor_id) !== String(user._id)) {
    throw new ApiError(403, 'Only the assigned donor can send location updates.');
  }

  if (!session.sharing) {
    throw new ApiError(403, 'Location sharing is turned off for this session.');
  }

  if (['completed', 'cancelled'].includes(session.status)) {
    throw new ApiError(400, `Cannot update location when session is ${session.status}.`);
  }

  if (session.status === 'arrived') {
    throw new ApiError(400, 'Donor has already arrived at the hospital.');
  }

  const now = new Date();
  if (session.last_update_at) {
    const elapsedMs = now.getTime() - new Date(session.last_update_at).getTime();
    if (elapsedMs < RATE_LIMIT_MS) {
      throw new ApiError(429, 'Location updates are rate-limited to once every 5 seconds.');
    }
  }

  // Reject implausible jumps (> 500m at > 250 km/h implied speed)
  if (
    Array.isArray(session.last_location?.coordinates) &&
    session.last_location.coordinates.length === 2 &&
    session.last_update_at
  ) {
    const [prevLng, prevLat] = session.last_location.coordinates;
    const jumpMeters = haversineMeters(prevLat, prevLng, lat, lng);
    const elapsedSeconds = Math.max(
      0.1,
      (now.getTime() - new Date(session.last_update_at).getTime()) / 1000
    );
    const impliedSpeedKmh = (jumpMeters / 1000) / (elapsedSeconds / 3600);
    if (jumpMeters > 500 && impliedSpeedKmh > MAX_PLAUSIBLE_SPEED_KMH) {
      throw new ApiError(400, 'Location update rejected due to implausible jump.');
    }
  }

  const [hospLng, hospLat] = session.hospital_location.coordinates;
  const straightMeters = Math.round(haversineMeters(lat, lng, hospLat, hospLng));
  const osrm = await fetchOsrmRoute(lat, lng, hospLat, hospLng);
  const distanceMeters = osrm ? osrm.distanceMeters : straightMeters;
  const etaMinutes = osrm ? osrm.etaMinutes : calculateFallbackEtaMinutes(straightMeters, 30);

  session.last_location = {
    type: 'Point',
    coordinates: [lng, lat],
  };
  session.last_update_at = now;
  session.distance_meters = distanceMeters;
  session.eta_minutes = etaMinutes;

  if (session.status === 'accepted') {
    session.status = 'on_the_way';
    session.on_the_way_at = session.on_the_way_at || now;
  }

  const donorFirst = getFirstName(user.fullName);

  // Auto-mark arrived when donor is within 100m of hospital
  if (straightMeters <= ARRIVAL_THRESHOLD_METERS) {
    session.status = 'arrived';
    session.arrived_at = session.arrived_at || now;
    session.eta_minutes = 0;

    if (!session.arrived_alert_sent) {
      session.arrived_alert_sent = true;
      session.nearby_alert_sent = true;
      await notifySessionStakeholders({
        session,
        bloodRequest,
        donorUser: user,
        type: 'DONOR_ARRIVED',
        title: `Donor arrived at ${bloodRequest.hospitalName}`,
        message: `${donorFirst} has arrived at ${bloodRequest.hospitalName} for request ${bloodRequest.requestCode}.`,
        priority: 'critical',
      });
    }

    await TrackingAudit.create({
      session_id: session._id,
      request_id: bloodRequest._id,
      actor_id: user._id,
      actor_role: user.role,
      event: 'status_change',
      metadata: { status: 'arrived', autoDetected: true },
    });
  } else if (straightMeters <= NEARBY_THRESHOLD_METERS && !session.nearby_alert_sent) {
    session.nearby_alert_sent = true;
    await notifySessionStakeholders({
      session,
      bloodRequest,
      donorUser: user,
      type: 'DONOR_NEARBY',
      title: `Donor nearby (${bloodRequest.requestCode})`,
      message: `${donorFirst} is within 1 km of ${bloodRequest.hospitalName} (ETA ~${etaMinutes} min).`,
      priority: 'high',
    });
  }

  await session.save();
  const payload = await broadcastSession(session, bloodRequest);
  return payload;
}

export async function updateSharingState({ id, user, sharing, permissionChoice }) {
  const { session, bloodRequest } = await resolveSessionAndRequestByParam(id);

  if (String(session.donor_id) !== String(user._id)) {
    throw new ApiError(403, 'Only the assigned donor can change location sharing.');
  }

  if (['completed', 'cancelled'].includes(session.status)) {
    throw new ApiError(400, `Cannot change sharing when session is ${session.status}.`);
  }

  if (!sharing) {
    await TrackingSession.updateOne(
      { _id: session._id },
      {
        $set: { sharing: false, distance_meters: null, eta_minutes: null },
        $unset: { last_location: 1 },
      }
    );

    const updated = await TrackingSession.findById(session._id);
    await TrackingAudit.create({
      session_id: session._id,
      request_id: bloodRequest._id,
      actor_id: user._id,
      actor_role: user.role,
      event: 'sharing_stop',
      permission_choice: permissionChoice || 'revoked',
      metadata: { reason: 'donor_stopped_sharing' },
    });

    return broadcastSession(updated, bloodRequest);
  }

  session.sharing = true;
  await session.save();

  await TrackingAudit.create({
    session_id: session._id,
    request_id: bloodRequest._id,
    actor_id: user._id,
    actor_role: user.role,
    event: 'permission_choice',
    permission_choice: 'shared',
    metadata: { resumed: true },
  });

  const donorFirst = getFirstName(user.fullName);
  await notifySessionStakeholders({
    session,
    bloodRequest,
    donorUser: user,
    type: 'TRACKING_STARTED',
    title: `Live tracking started (${bloodRequest.requestCode})`,
    message: `${donorFirst} started sharing live location for request ${bloodRequest.requestCode}.`,
    priority: 'high',
  });

  return broadcastSession(session, bloodRequest);
}

export async function updateTrackingSessionStatus({ id, user, nextStatus }) {
  const { session, bloodRequest } = await resolveSessionAndRequestByParam(id);
  const { allowed, viewerRole } = await getAuthorizedViewerContext(bloodRequest, session, user);

  if (!allowed) {
    throw new ApiError(403, 'You are not authorized to update this tracking session.');
  }

  if (['completed', 'cancelled'].includes(session.status)) {
    throw new ApiError(400, `Tracking session is already ${session.status}.`);
  }

  const donorAllowed = ['on_the_way', 'arrived', 'cancelled'];
  const requesterAllowed = ['completed', 'cancelled'];

  if (viewerRole === 'donor' && !donorAllowed.includes(nextStatus)) {
    throw new ApiError(403, 'Donors can only update status to on_the_way, arrived, or cancelled.');
  }

  if ((viewerRole === 'patient' || viewerRole === 'hospital') && !requesterAllowed.includes(nextStatus)) {
    throw new ApiError(403, 'Patients and hospitals can only mark a session completed or cancelled.');
  }

  const now = new Date();
  if (nextStatus === 'on_the_way') {
    if (session.status !== 'accepted') {
      throw new ApiError(400, `Cannot transition from ${session.status} to on_the_way.`);
    }
    session.status = 'on_the_way';
    session.on_the_way_at = now;
    await session.save();
  } else if (nextStatus === 'arrived') {
    if (!['accepted', 'on_the_way'].includes(session.status)) {
      throw new ApiError(400, `Cannot transition from ${session.status} to arrived.`);
    }
    session.status = 'arrived';
    session.arrived_at = now;
    session.eta_minutes = 0;
    if (!session.arrived_alert_sent) {
      session.arrived_alert_sent = true;
      const donorUser = await User.findById(session.donor_id).select('fullName').lean();
      const donorFirst = getFirstName(donorUser?.fullName);
      await notifySessionStakeholders({
        session,
        bloodRequest,
        donorUser: { _id: session.donor_id, fullName: donorUser?.fullName },
        type: 'DONOR_ARRIVED',
        title: `Donor arrived at ${bloodRequest.hospitalName}`,
        message: `${donorFirst} arrived at ${bloodRequest.hospitalName} for request ${bloodRequest.requestCode}.`,
        priority: 'critical',
      });
    }
    await session.save();
  } else if (nextStatus === 'completed' || nextStatus === 'cancelled') {
    await TrackingSession.updateOne(
      { _id: session._id },
      {
        $set: {
          status: nextStatus,
          sharing: false,
          ended_at: now,
        },
        $unset: { last_location: 1 },
      }
    );

    if (
      nextStatus === 'completed' &&
      !['Fulfilled', 'Rejected', 'Cancelled'].includes(bloodRequest.status)
    ) {
      bloodRequest.status = 'Fulfilled';
      bloodRequest.fulfilledUnits = bloodRequest.requiredUnits;
      bloodRequest.statusHistory.push({
        status: 'Fulfilled',
        changedBy: user._id,
        note: 'Donation completed via live donor tracking',
        changedAt: now,
      });
      await bloodRequest.save();
    }

    if (nextStatus === 'completed') {
      await Notification.updateMany(
        {
          $or: [{ request_id: bloodRequest._id }, { relatedId: bloodRequest._id }],
          type: { $in: ['NEW_REQUEST', 'matching_request'] },
          action_status: 'pending',
        },
        { $set: { action_status: null } }
      );
    }
  }

  const updated = await TrackingSession.findById(session._id);

  await TrackingAudit.create({
    session_id: session._id,
    request_id: bloodRequest._id,
    actor_id: user._id,
    actor_role: user.role,
    event: ['completed', 'cancelled'].includes(nextStatus) ? 'session_end' : 'status_change',
    metadata: { status: nextStatus },
  });

  return broadcastSession(updated, bloodRequest);
}
