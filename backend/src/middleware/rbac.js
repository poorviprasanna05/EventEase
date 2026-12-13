import { CLUB_STATUS, ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Restricts route access to users matching one of the allowed roles.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new ApiError(401, 'Authentication required.', {
          code: 'AUTH_REQUIRED',
        })
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, 'You do not have permission to perform this action.', {
          code: 'FORBIDDEN',
        })
      );
    }

    return next();
  };
}

/**
 * Ensures the logged-in user is a Club Coordinator with an approved club.
 */
export function requireApprovedClub(req, _res, next) {
  if (!req.user || req.user.role !== ROLES.CLUB_ADMIN) {
    return next(
      new ApiError(403, 'Only approved club coordinators can perform this action.', {
        code: 'FORBIDDEN',
      })
    );
  }

  if (!req.club || req.club.status !== CLUB_STATUS.APPROVED) {
    return next(
      new ApiError(403, 'Your club must be approved by Main Admin before accessing this feature.', {
        code: 'CLUB_NOT_APPROVED',
      })
    );
  }

  return next();
}
