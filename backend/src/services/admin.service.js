import { CLUB_STATUS, NOTIFICATION_TYPES, ROLES } from '../constants/roles.js';
import { Club } from '../models/Club.js';
import { Notification } from '../models/Notification.js';
import { StudentRecord } from '../models/StudentRecord.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword } from '../utils/password.js';
import { runInTransaction } from '../utils/transaction.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listAllClubs({ status, department, q } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (department) filter.department = new RegExp(`^${escapeRegex(department.trim())}$`, 'i');
  if (q) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { facultyCoordinatorName: regex }];
  }

  return Club.find(filter)
    .populate('adminUserId', 'name email isActive')
    .sort({ createdAt: -1 });
}

const CLUB_STATUS_NOTIFICATIONS = {
  [CLUB_STATUS.APPROVED]: {
    type: NOTIFICATION_TYPES.CLUB_APPROVED,
    title: 'Club Approved',
    buildMessage: (club) =>
      `Your club "${club.name}" has been approved by Main Admin. You can now log in and manage events.`,
  },
  [CLUB_STATUS.REJECTED]: {
    type: NOTIFICATION_TYPES.CLUB_REJECTED,
    title: 'Club Registration Rejected',
    buildMessage: (club, reason) =>
      `Your club "${club.name}" registration was rejected.${reason ? ` Reason: ${reason}` : ''}`,
  },
  [CLUB_STATUS.DEACTIVATED]: {
    type: NOTIFICATION_TYPES.CLUB_DEACTIVATED,
    title: 'Club Deactivated',
    buildMessage: (club) =>
      `Your club "${club.name}" has been deactivated by Main Admin. Contact administration for details.`,
  },
};

export async function updateClubStatus({ clubId, status, rejectionReason, reviewerId }) {
  return runInTransaction(async (session) => {
    const club = await Club.findById(clubId).session(session);
    if (!club) {
      throw new ApiError(404, 'Club not found.', { code: 'CLUB_NOT_FOUND' });
    }

    club.status = status;
    club.reviewedBy = reviewerId;
    club.reviewedAt = new Date();
    club.rejectionReason = status === CLUB_STATUS.REJECTED ? rejectionReason : undefined;
    await club.save({ session });

    const notifTemplate = CLUB_STATUS_NOTIFICATIONS[status];
    if (notifTemplate) {
      await Notification.create(
        [
          {
            userId: club.adminUserId,
            type: notifTemplate.type,
            title: notifTemplate.title,
            message: notifTemplate.buildMessage(club, rejectionReason),
            relatedEntityType: 'club',
            relatedEntityId: club._id,
          },
        ],
        { session }
      );
    }

    return club;
  });
}

export async function listUsers({ role, isActive, q } = {}) {
  const filter = {};
  if (role) filter.role = role;
  if (typeof isActive === 'boolean') filter.isActive = isActive;
  if (q) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { usn: regex }];
  }

  return User.find(filter).populate('clubId', 'name status').sort({ createdAt: -1 });
}

export async function createManagementUser({ name, email, password, role, department }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.', {
      code: 'EMAIL_TAKEN',
    });
  }

  const passwordHash = await hashPassword(password);
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    department: department?.trim(),
    isActive: true,
  });

  return user.toJSON();
}

export async function updateUserActiveStatus({ targetUserId, isActive, actorUserId }) {
  if (targetUserId === actorUserId.toString() && !isActive) {
    throw new ApiError(400, 'Main Admin cannot deactivate their own account.', {
      code: 'SELF_DEACTIVATION_BLOCKED',
    });
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new ApiError(404, 'User not found.', { code: 'USER_NOT_FOUND' });
  }

  if (targetUser.role === ROLES.MAIN_ADMIN && !isActive) {
    throw new ApiError(403, 'Main Admin accounts cannot be deactivated via this endpoint.', {
      code: 'PROTECTED_ROLE',
    });
  }

  targetUser.isActive = isActive;
  await targetUser.save();
  return targetUser.toJSON();
}

export async function listStudentRecords({ department, isEligible, isRegistered, q } = {}) {
  const filter = {};
  if (department) filter.department = new RegExp(`^${escapeRegex(department.trim())}$`, 'i');
  if (typeof isEligible === 'boolean') filter.isEligible = isEligible;
  if (typeof isRegistered === 'boolean') filter.isRegistered = isRegistered;
  if (q) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ usn: regex }, { fullName: regex }, { collegeEmail: regex }];
  }

  return StudentRecord.find(filter).sort({ usn: 1 });
}

export async function createStudentRecord(data) {
  const normalizedUsn = data.usn.trim().toUpperCase();
  const existing = await StudentRecord.findOne({ usn: normalizedUsn });
  if (existing) {
    throw new ApiError(409, `Student record for USN ${normalizedUsn} already exists.`, {
      code: 'USN_ALREADY_EXISTS',
    });
  }

  return StudentRecord.create({
    ...data,
    usn: normalizedUsn,
    isRegistered: false,
  });
}

export async function bulkCreateStudentRecords(records) {
  const seenInBatch = new Set();
  const normalized = [];
  const skippedUsns = [];

  for (const item of records) {
    const usn = item.usn.trim().toUpperCase();
    if (seenInBatch.has(usn)) {
      skippedUsns.push({ usn, reason: 'Duplicate in upload batch' });
      continue;
    }
    seenInBatch.add(usn);
    normalized.push({
      ...item,
      usn,
      isRegistered: false,
    });
  }

  const existingRecords = await StudentRecord.find({
    usn: { $in: normalized.map((r) => r.usn) },
  }).select('usn');
  const existingSet = new Set(existingRecords.map((r) => r.usn));

  const toInsert = [];
  for (const item of normalized) {
    if (existingSet.has(item.usn)) {
      skippedUsns.push({ usn: item.usn, reason: 'Already exists in directory' });
    } else {
      toInsert.push(item);
    }
  }

  const inserted = toInsert.length ? await StudentRecord.insertMany(toInsert) : [];

  return {
    insertedCount: inserted.length,
    skippedCount: skippedUsns.length,
    skippedUsns,
  };
}

export async function updateStudentRecord(id, updates) {
  const record = await StudentRecord.findById(id);
  if (!record) {
    throw new ApiError(404, 'Student record not found.', { code: 'STUDENT_RECORD_NOT_FOUND' });
  }

  Object.assign(record, updates);
  await record.save();
  return record;
}

export async function deleteStudentRecord(id) {
  const record = await StudentRecord.findById(id);
  if (!record) {
    throw new ApiError(404, 'Student record not found.', { code: 'STUDENT_RECORD_NOT_FOUND' });
  }

  if (record.isRegistered) {
    throw new ApiError(409, 'Cannot delete a USN record that is already linked to a registered student.', {
      code: 'USN_IN_USE',
    });
  }

  await record.deleteOne();
}
