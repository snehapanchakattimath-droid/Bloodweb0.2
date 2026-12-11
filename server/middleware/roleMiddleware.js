import { ApiError } from '../utils/ApiError.js';

export function authorizeRoles(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => String(r).trim().toLowerCase());

  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }

    const userRole = String(req.user.role || '').trim().toLowerCase();
    if (!normalizedAllowed.includes(userRole)) {
      return next(
        new ApiError(
          403,
          `Access denied. Required role: ${allowedRoles.join(' or ')}. Currently logged in as: ${userRole}.`
        )
      );
    }

    return next();
  };
}
