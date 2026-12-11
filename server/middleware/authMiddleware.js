import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyToken } from '../utils/jwt.js';

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  // EventSource cannot set custom headers, so allow explicit token query param on SSE stream
  if (req.originalUrl?.startsWith('/api/notifications/stream') && req.query?.token) {
    return String(req.query.token).trim();
  }

  // Per-tab SPA requests opt into strict session isolation and never inherit shared cookies
  if (String(req.headers['x-auth-mode'] || '').toLowerCase() === 'session') {
    return null;
  }

  const cookieToken = req.cookies?.[env.cookieName];
  if (cookieToken) return cookieToken;

  return null;
}

export const protect = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new ApiError(401, 'Authentication required. Please log in.');
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired authentication token.');
  }

  const user = await User.findById(decoded.userId);
  if (!user) {
    throw new ApiError(401, 'User account no longer exists.');
  }

  if (
    decoded.role &&
    String(decoded.role).trim().toLowerCase() !== String(user.role).trim().toLowerCase()
  ) {
    throw new ApiError(401, 'Session role changed. Please log in again.');
  }

  if (user.status === 'suspended') {
    throw new ApiError(403, 'Your account has been suspended. Please contact support.');
  }

  req.user = user;
  next();
});

export const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    return next();
  }

  try {
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.userId);
    if (user && user.status !== 'suspended') {
      req.user = user;
    }
  } catch {
    // Ignore invalid optional token
  }

  return next();
});
