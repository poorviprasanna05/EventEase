import { CLUB_STATUS, ROLES } from '../constants/roles.js';
import { Club } from '../models/Club.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * Verifies the Bearer JWT, loads the user from MongoDB to confirm they are
 * still active, and checks whether the password was changed after token issue.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required. Please log in.', {
        code: 'AUTH_REQUIRED',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token is missing.', {
        code: 'AUTH_REQUIRED',
      });
    }

    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);

    if (!user) {
      throw new ApiError(401, 'User account no longer exists.', {
        code: 'USER_NOT_FOUND',
      });
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Your account has been deactivated. Contact Main Admin.', {
        code: 'ACCOUNT_DEACTIVATED',
      });
    }

    if (user.passwordChangedAt && payload.iat) {
      const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (changedAtSeconds > payload.iat) {
        throw new ApiError(401, 'Password was changed recently. Please log in again.', {
          code: 'TOKEN_INVALIDATED',
        });
      }
    }

    req.user = user;

    if (user.role === ROLES.CLUB_ADMIN && user.clubId) {
      req.club = await Club.findById(user.clubId);
      if (req.club && req.club.status !== CLUB_STATUS.APPROVED) {
        throw new ApiError(
          403,
          `Your club is currently ${req.club.status}. Access is restricted until approved.`,
          { code: 'CLUB_NOT_APPROVED' }
        );
      }
    }

    return next();
  } catch (error) {
    return next(error);
  }
}
