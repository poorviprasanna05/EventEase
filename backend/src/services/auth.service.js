import { CLUB_STATUS, ROLES } from '../constants/roles.js';
import { Club } from '../models/Club.js';
import { StudentRecord } from '../models/StudentRecord.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { signAccessToken } from '../utils/jwt.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { runInTransaction } from '../utils/transaction.js';

function normalizeUsn(usn) {
  return usn.trim().toUpperCase();
}

export async function verifyStudentUsn(rawUsn) {
  const usn = normalizeUsn(rawUsn);
  const record = await StudentRecord.findOne({ usn });

  if (!record) {
    throw new ApiError(404, 'USN not found in the authorized college student directory.', {
      code: 'USN_NOT_FOUND',
    });
  }

  if (!record.isEligible) {
    throw new ApiError(403, 'This USN is not marked eligible for EventEase registration.', {
      code: 'USN_NOT_ELIGIBLE',
    });
  }

  if (record.isRegistered) {
    throw new ApiError(409, 'An EventEase account already exists for this USN. Please log in.', {
      code: 'USN_ALREADY_REGISTERED',
    });
  }

  return {
    usn: record.usn,
    fullName: record.fullName,
    department: record.department,
    semester: record.semester,
  };
}

export async function registerStudent({ usn: rawUsn, email, password, name }) {
  const usn = normalizeUsn(rawUsn);
  const normalizedEmail = email.trim().toLowerCase();

  return runInTransaction(async (session) => {
    const record = await StudentRecord.findOne({ usn }).session(session);
    if (!record) {
      throw new ApiError(404, 'USN not found in the authorized college student directory.', {
        code: 'USN_NOT_FOUND',
      });
    }
    if (!record.isEligible) {
      throw new ApiError(403, 'This USN is not marked eligible for EventEase registration.', {
        code: 'USN_NOT_ELIGIBLE',
      });
    }
    if (record.isRegistered) {
      throw new ApiError(409, 'An EventEase account already exists for this USN. Please log in.', {
        code: 'USN_ALREADY_REGISTERED',
      });
    }

    const existingEmail = await User.findOne({ email: normalizedEmail }).session(session);
    if (existingEmail) {
      throw new ApiError(409, 'An account with this email already exists.', {
        code: 'EMAIL_TAKEN',
      });
    }

    const passwordHash = await hashPassword(password);

    const [studentUser] = await User.create(
      [
        {
          name: (name || record.fullName).trim(),
          email: normalizedEmail,
          passwordHash,
          role: ROLES.STUDENT,
          usn: record.usn,
          department: record.department,
          isActive: true,
        },
      ],
      { session }
    );

    record.isRegistered = true;
    await record.save({ session });

    const token = signAccessToken(studentUser);
    return {
      token,
      user: studentUser.toJSON(),
    };
  });
}

export async function registerClub({
  coordinatorName,
  email,
  password,
  clubName,
  department,
  description,
  contactEmail,
  facultyCoordinatorName,
  facultyCoordinatorEmail,
}) {
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedClubName = clubName.trim();

  return runInTransaction(async (session) => {
    const existingEmail = await User.findOne({ email: normalizedEmail }).session(session);
    if (existingEmail) {
      throw new ApiError(409, 'An account with this coordinator email already exists.', {
        code: 'EMAIL_TAKEN',
      });
    }

    const existingClub = await Club.findOne({
      name: { $regex: `^${trimmedClubName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    }).session(session);
    if (existingClub) {
      throw new ApiError(409, 'A club with this name is already registered.', {
        code: 'CLUB_NAME_TAKEN',
      });
    }

    const passwordHash = await hashPassword(password);

    const [coordinatorUser] = await User.create(
      [
        {
          name: coordinatorName.trim(),
          email: normalizedEmail,
          passwordHash,
          role: ROLES.CLUB_ADMIN,
          department: department.trim(),
          isActive: true,
        },
      ],
      { session }
    );

    const [club] = await Club.create(
      [
        {
          name: trimmedClubName,
          department: department.trim(),
          description: description.trim(),
          contactEmail: (contactEmail || normalizedEmail).trim().toLowerCase(),
          facultyCoordinatorName: facultyCoordinatorName.trim(),
          facultyCoordinatorEmail: facultyCoordinatorEmail.trim().toLowerCase(),
          adminUserId: coordinatorUser._id,
          status: CLUB_STATUS.PENDING,
        },
      ],
      { session }
    );

    coordinatorUser.clubId = club._id;
    await coordinatorUser.save({ session });

    return {
      club,
      coordinator: coordinatorUser.toJSON(),
    };
  });
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.', {
      code: 'INVALID_CREDENTIALS',
    });
  }

  const passwordMatches = await comparePassword(password, user.passwordHash);
  if (!passwordMatches) {
    throw new ApiError(401, 'Invalid email or password.', {
      code: 'INVALID_CREDENTIALS',
    });
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact Main Admin.', {
      code: 'ACCOUNT_DEACTIVATED',
    });
  }

  let club = null;
  if (user.role === ROLES.CLUB_ADMIN) {
    club = await Club.findById(user.clubId);
    if (!club) {
      throw new ApiError(403, 'No club is linked to this coordinator account.', {
        code: 'CLUB_NOT_FOUND',
      });
    }

    if (club.status === CLUB_STATUS.PENDING) {
      throw new ApiError(403, 'Your club registration is pending Main Admin approval.', {
        code: 'CLUB_PENDING_APPROVAL',
      });
    }

    if (club.status === CLUB_STATUS.REJECTED) {
      const reason = club.rejectionReason ? ` Reason: ${club.rejectionReason}` : '';
      throw new ApiError(403, `Your club registration was rejected.${reason}`, {
        code: 'CLUB_REJECTED',
      });
    }

    if (club.status === CLUB_STATUS.DEACTIVATED) {
      throw new ApiError(403, 'Your club has been deactivated by Main Admin.', {
        code: 'CLUB_DEACTIVATED',
      });
    }
  }

  const token = signAccessToken(user);

  return {
    token,
    user: user.toJSON(),
    club,
  };
}
