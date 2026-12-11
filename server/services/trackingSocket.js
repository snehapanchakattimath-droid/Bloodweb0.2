import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { corsOptions } from '../config/cors.js';
import { env } from '../config/env.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { Hospital } from '../models/Hospital.js';
import { TrackingSession } from '../models/TrackingSession.js';
import { User } from '../models/User.js';
import { verifyToken } from '../utils/jwt.js';

let ioInstance = null;

export function getTrackRoom(requestId) {
  return `track:${String(requestId)}`;
}

export function getUserRoom(userId) {
  return `user:${String(userId)}`;
}

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

async function authorizeSocketTrackAccess(requestId, user) {
  if (!mongoose.Types.ObjectId.isValid(requestId)) {
    return { allowed: false, reason: 'Invalid request ID' };
  }

  const bloodRequest = await BloodRequest.findById(requestId).lean();
  if (!bloodRequest) {
    return { allowed: false, reason: 'Blood request not found' };
  }

  const session = await TrackingSession.findOne({ request_id: bloodRequest._id })
    .sort({ createdAt: -1 })
    .lean();

  const userIdStr = String(user._id);

  if (session) {
    if (String(session.donor_id) === userIdStr) return { allowed: true };
    if (session.patient_id && String(session.patient_id) === userIdStr) return { allowed: true };
    if (session.hospital_user_id && String(session.hospital_user_id) === userIdStr) {
      return { allowed: true };
    }
  }

  if (String(bloodRequest.requesterUserId) === userIdStr) {
    return { allowed: true };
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
      if (isLinked) return { allowed: true };
    }
  }

  return { allowed: false, reason: 'Forbidden: you do not have access to this tracking session' };
}

export function initTrackingSocket(httpServer) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(httpServer, {
    cors: {
      origin: corsOptions.origin,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      let token = socket.handshake.auth?.token;
      if (!token && socket.handshake.headers?.authorization?.startsWith('Bearer ')) {
        token = socket.handshake.headers.authorization.slice(7).trim();
      }
      if (!token && socket.handshake.headers?.cookie) {
        const cookies = parseCookies(socket.handshake.headers.cookie);
        token = cookies[env.cookieName];
      }

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyToken(token);
      const user = await User.findById(decoded.userId);
      if (!user || user.status === 'suspended') {
        return next(new Error('Invalid or suspended user'));
      }
      if (
        decoded.role &&
        String(decoded.role).trim().toLowerCase() !== String(user.role).trim().toLowerCase()
      ) {
        return next(new Error('Session role mismatch'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid or expired authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user?._id) {
      socket.join(getUserRoom(socket.user._id));
    }

    socket.on('join:track', async (requestId, ack) => {
      try {
        const check = await authorizeSocketTrackAccess(requestId, socket.user);
        if (!check.allowed) {
          if (typeof ack === 'function') ack({ ok: false, error: check.reason });
          return;
        }
        const room = getTrackRoom(requestId);
        await socket.join(room);
        if (typeof ack === 'function') ack({ ok: true, room });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, error: 'Unable to join tracking room' });
      }
    });

    socket.on('leave:track', (requestId) => {
      if (requestId) {
        socket.leave(getTrackRoom(requestId));
      }
    });
  });

  return ioInstance;
}

export function getTrackingIO() {
  return ioInstance;
}

export function emitTrackingUpdate(requestId, payload) {
  if (!ioInstance) return;
  ioInstance.to(getTrackRoom(requestId)).emit('tracking:update', payload);
}

export function emitUserNotification(userId, notification) {
  if (!ioInstance || !userId) return;
  ioInstance.to(getUserRoom(userId)).emit('notification:new', notification);
}

export function emitNotificationUpdated(userId, notification) {
  if (!ioInstance || !userId) return;
  ioInstance.to(getUserRoom(userId)).emit('notification:updated', notification);
}
