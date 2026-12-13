import { CLUB_STATUS, MANAGEMENT_ROLES, ROLES } from '../constants/roles.js';
import { Club } from '../models/Club.js';
import { ApiError } from '../utils/ApiError.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PRIVILEGED_VIEW_ROLES = new Set([ROLES.MAIN_ADMIN, ...MANAGEMENT_ROLES]);

/**
 * Explore clubs (read-only for students). Students & club admins only see approved clubs.
 */
export async function exploreClubs({ requesterRole, q, department, status } = {}) {
  const filter = {};

  if (PRIVILEGED_VIEW_ROLES.has(requesterRole)) {
    if (status) filter.status = status;
  } else {
    filter.status = CLUB_STATUS.APPROVED;
  }

  if (department) {
    filter.department = new RegExp(`^${escapeRegex(department.trim())}$`, 'i');
  }

  if (q) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { facultyCoordinatorName: regex }];
  }

  return Club.find(filter)
    .select('name department description contactEmail logoUrl facultyCoordinatorName facultyCoordinatorEmail status createdAt')
    .sort({ name: 1 });
}

export async function getClubById({ clubId, requesterRole, requesterClubId }) {
  const club = await Club.findById(clubId).select(
    'name department description contactEmail logoUrl facultyCoordinatorName facultyCoordinatorEmail status createdAt'
  );

  if (!club) {
    throw new ApiError(404, 'Club not found.', { code: 'CLUB_NOT_FOUND' });
  }

  const isPrivileged = PRIVILEGED_VIEW_ROLES.has(requesterRole);
  const isOwnClub = requesterClubId && club._id.toString() === requesterClubId.toString();

  if (!isPrivileged && !isOwnClub && club.status !== CLUB_STATUS.APPROVED) {
    throw new ApiError(404, 'Club not found.', { code: 'CLUB_NOT_FOUND' });
  }

  return club;
}

export async function updateMyClub({ clubId, updates }) {
  const club = await Club.findById(clubId);
  if (!club) {
    throw new ApiError(404, 'Club not found.', { code: 'CLUB_NOT_FOUND' });
  }

  if (club.status !== CLUB_STATUS.APPROVED) {
    throw new ApiError(403, 'Only approved clubs can update their club information.', {
      code: 'CLUB_NOT_APPROVED',
    });
  }

  const allowedFields = [
    'description',
    'contactEmail',
    'facultyCoordinatorName',
    'facultyCoordinatorEmail',
    'logoUrl',
  ];

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      club[field] = updates[field];
    }
  }

  await club.save();
  return club;
}
