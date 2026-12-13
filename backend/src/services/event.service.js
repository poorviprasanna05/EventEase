import { removePosterFileIfExists, saveValidatedPosterFile } from '../config/upload.js';
import {
  CLUB_STATUS,
  EVENT_STATUS,
  NOTIFICATION_TYPES,
  REGISTRATION_STATUS,
  ROLES,
} from '../constants/roles.js';
import { BookingLock } from '../models/BookingLock.js';
import { Club } from '../models/Club.js';
import { Event } from '../models/Event.js';
import { Notification } from '../models/Notification.js';
import { Registration } from '../models/Registration.js';
import { Venue } from '../models/Venue.js';
import { ApiError } from '../utils/ApiError.js';
import { formatCollegeDateTime, parseCollegeDateTime } from '../utils/timezone.js';
import { runInTransaction } from '../utils/transaction.js';
import { checkSchedulingAvailability } from './scheduling.service.js';

const GLOBAL_BOOKING_LOCK_ID = 'global_schedule_lock';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function ensureBookingLockInitialized() {
  try {
    await BookingLock.updateOne(
      { _id: GLOBAL_BOOKING_LOCK_ID },
      { $setOnInsert: { lockVersion: 0 } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }
  }
}

async function acquireBookingLock(session) {
  await BookingLock.findOneAndUpdate(
    { _id: GLOBAL_BOOKING_LOCK_ID },
    { $inc: { lockVersion: 1 } },
    { session, new: true }
  );
}

function parseAndValidateTimes({ startInput, endInput, deadlineInput }) {
  const startTime = parseCollegeDateTime(startInput);
  const endTime = parseCollegeDateTime(endInput);

  if (!startTime || !endTime) {
    throw new ApiError(400, 'Invalid startTime or endTime format. Use ISO date-time.', {
      code: 'INVALID_DATE_TIME',
    });
  }

  if (endTime <= startTime) {
    throw new ApiError(400, 'Event end time must be strictly after start time.', {
      code: 'INVALID_TIME_RANGE',
    });
  }

  let registrationDeadline = startTime;
  if (deadlineInput !== undefined && deadlineInput !== null && deadlineInput !== '') {
    registrationDeadline = parseCollegeDateTime(deadlineInput);
    if (!registrationDeadline) {
      throw new ApiError(400, 'Invalid registrationDeadline format.', {
        code: 'INVALID_DEADLINE',
      });
    }
    if (registrationDeadline > startTime) {
      throw new ApiError(400, 'Registration deadline cannot be after event start time.', {
        code: 'INVALID_DEADLINE_RANGE',
      });
    }
  }

  return { startTime, endTime, registrationDeadline };
}

function attachISTFormatting(eventDoc) {
  const obj = eventDoc.toObject ? eventDoc.toObject() : { ...eventDoc };
  return {
    ...obj,
    startTimeIST: formatCollegeDateTime(obj.startTime)?.display,
    endTimeIST: formatCollegeDateTime(obj.endTime)?.display,
    registrationDeadlineIST: obj.registrationDeadline
      ? formatCollegeDateTime(obj.registrationDeadline)?.display
      : null,
  };
}

export async function previewAvailability({
  venueId,
  startTime: rawStart,
  endTime: rawEnd,
  isCollegeWideExclusive = false,
  excludeEventId = null,
}) {
  const { startTime, endTime } = parseAndValidateTimes({
    startInput: rawStart,
    endInput: rawEnd,
  });

  const venue = await Venue.findById(venueId);
  if (!venue) {
    throw new ApiError(404, 'Venue not found.', { code: 'VENUE_NOT_FOUND' });
  }
  if (!venue.isActive) {
    throw new ApiError(409, `Venue "${venue.name}" is currently inactive.`, {
      code: 'VENUE_INACTIVE',
    });
  }

  return checkSchedulingAvailability({
    venueId,
    startTime,
    endTime,
    isCollegeWideExclusive,
    excludeEventId,
  });
}

export async function createEvent({ payload, posterFile, requester }) {
  const { startTime, endTime, registrationDeadline } = parseAndValidateTimes({
    startInput: payload.startTime,
    endInput: payload.endTime,
    deadlineInput: payload.registrationDeadline,
  });

  let targetClubId;
  if (requester.role === ROLES.CLUB_ADMIN) {
    if (payload.clubId && payload.clubId !== requester.clubId?.toString()) {
      throw new ApiError(403, 'Club coordinators can only create events for their own club.', {
        code: 'CROSS_CLUB_FORBIDDEN',
      });
    }
    targetClubId = requester.clubId;
  } else if (requester.role === ROLES.MAIN_ADMIN) {
    if (!payload.clubId) {
      throw new ApiError(400, 'Main Admin must specify a clubId when creating an event.', {
        code: 'CLUB_ID_REQUIRED',
      });
    }
    targetClubId = payload.clubId;
  }

  const savedPosterUrl = await saveValidatedPosterFile(posterFile);

  try {
    await ensureBookingLockInitialized();

    const created = await runInTransaction(async (session) => {
      await acquireBookingLock(session);

      const club = await Club.findById(targetClubId).session(session);
      if (!club) {
        throw new ApiError(404, 'Club not found.', { code: 'CLUB_NOT_FOUND' });
      }
      if (club.status !== CLUB_STATUS.APPROVED) {
        throw new ApiError(403, 'Events can only be created for approved clubs.', {
          code: 'CLUB_NOT_APPROVED',
        });
      }

      const venue = await Venue.findById(payload.venueId).session(session);
      if (!venue) {
        throw new ApiError(404, 'Venue not found.', { code: 'VENUE_NOT_FOUND' });
      }
      if (!venue.isActive) {
        throw new ApiError(409, `Venue "${venue.name}" is currently inactive.`, {
          code: 'VENUE_INACTIVE',
        });
      }

      if (payload.capacity > venue.capacity) {
        throw new ApiError(
          400,
          `Event capacity (${payload.capacity}) cannot exceed venue "${venue.name}" capacity (${venue.capacity}).`,
          { code: 'CAPACITY_EXCEEDS_VENUE' }
        );
      }

      const availability = await checkSchedulingAvailability({
        venueId: venue._id,
        startTime,
        endTime,
        isCollegeWideExclusive: Boolean(payload.isCollegeWideExclusive),
        session,
      });

      if (!availability.available) {
        throw new ApiError(409, availability.reason, {
          code: availability.conflictType,
          details: {
            conflictingEvent: availability.conflictingEvent,
            conflictingEvents: availability.conflictingEvents || null,
            suggestedSlot: availability.suggestedSlot,
            noSlotMessage: availability.noSlotMessage || null,
          },
        });
      }

      const [event] = await Event.create(
        [
          {
            title: payload.title.trim(),
            description: payload.description.trim(),
            category: payload.category.trim(),
            department: (payload.department || club.department).trim(),
            clubId: club._id,
            venueId: venue._id,
            createdBy: requester._id,
            facultyCoordinatorName: (
              payload.facultyCoordinatorName || club.facultyCoordinatorName
            ).trim(),
            posterUrl: savedPosterUrl,
            startTime,
            endTime,
            registrationDeadline,
            isCollegeWideExclusive: Boolean(payload.isCollegeWideExclusive),
            capacity: payload.capacity,
            registeredCount: 0,
            status: EVENT_STATUS.CONFIRMED,
          },
        ],
        { session }
      );

      await event.populate([
        { path: 'clubId', select: 'name department facultyCoordinatorName' },
        { path: 'venueId', select: 'name building capacity' },
      ]);

      return attachISTFormatting(event);
    });

    return created;
  } catch (error) {
    if (savedPosterUrl) {
      await removePosterFileIfExists(savedPosterUrl);
    }
    throw error;
  }
}

export async function updateEvent({ eventId, payload, posterFile, requester }) {
  const newPosterUrl = await saveValidatedPosterFile(posterFile);
  let previousPosterUrl = null;

  try {
    await ensureBookingLockInitialized();

    const updated = await runInTransaction(async (session) => {
      await acquireBookingLock(session);

      const event = await Event.findById(eventId).session(session);
      if (!event) {
        throw new ApiError(404, 'Event not found.', { code: 'EVENT_NOT_FOUND' });
      }

      if (
        requester.role === ROLES.CLUB_ADMIN &&
        event.clubId.toString() !== requester.clubId?.toString()
      ) {
        throw new ApiError(403, 'You can only edit events belonging to your own club.', {
          code: 'CROSS_CLUB_FORBIDDEN',
        });
      }

      if (event.status === EVENT_STATUS.CANCELLED) {
        throw new ApiError(409, 'Cancelled events cannot be edited.', {
          code: 'EVENT_ALREADY_CANCELLED',
        });
      }

      const nextStartInput = payload.startTime ?? event.startTime;
      const nextEndInput = payload.endTime ?? event.endTime;
      const nextDeadlineInput =
        payload.registrationDeadline !== undefined
          ? payload.registrationDeadline
          : payload.startTime !== undefined && !event.registrationDeadline
            ? nextStartInput
            : event.registrationDeadline;

      const { startTime, endTime, registrationDeadline } = parseAndValidateTimes({
        startInput: nextStartInput,
        endInput: nextEndInput,
        deadlineInput: nextDeadlineInput,
      });

      const nextVenueId = payload.venueId ?? event.venueId;
      const nextCapacity = payload.capacity ?? event.capacity;
      const nextExclusive =
        payload.isCollegeWideExclusive !== undefined
          ? Boolean(payload.isCollegeWideExclusive)
          : event.isCollegeWideExclusive;

      if (nextCapacity < event.registeredCount) {
        throw new ApiError(
          409,
          `Cannot reduce capacity to ${nextCapacity} because ${event.registeredCount} students are already registered.`,
          { code: 'CAPACITY_BELOW_REGISTERED' }
        );
      }

      const venue = await Venue.findById(nextVenueId).session(session);
      if (!venue) {
        throw new ApiError(404, 'Venue not found.', { code: 'VENUE_NOT_FOUND' });
      }
      if (!venue.isActive) {
        throw new ApiError(409, `Venue "${venue.name}" is currently inactive.`, {
          code: 'VENUE_INACTIVE',
        });
      }
      if (nextCapacity > venue.capacity) {
        throw new ApiError(
          400,
          `Event capacity (${nextCapacity}) cannot exceed venue "${venue.name}" capacity (${venue.capacity}).`,
          { code: 'CAPACITY_EXCEEDS_VENUE' }
        );
      }

      const availability = await checkSchedulingAvailability({
        venueId: venue._id,
        startTime,
        endTime,
        isCollegeWideExclusive: nextExclusive,
        excludeEventId: event._id,
        session,
      });

      if (!availability.available) {
        throw new ApiError(409, availability.reason, {
          code: availability.conflictType,
          details: {
            conflictingEvent: availability.conflictingEvent,
            conflictingEvents: availability.conflictingEvents || null,
            suggestedSlot: availability.suggestedSlot,
            noSlotMessage: availability.noSlotMessage || null,
          },
        });
      }

      if (payload.title !== undefined) event.title = payload.title.trim();
      if (payload.description !== undefined) event.description = payload.description.trim();
      if (payload.category !== undefined) event.category = payload.category.trim();
      if (payload.department !== undefined) event.department = payload.department.trim();
      if (payload.facultyCoordinatorName !== undefined) {
        event.facultyCoordinatorName = payload.facultyCoordinatorName.trim();
      }
      event.venueId = venue._id;
      event.startTime = startTime;
      event.endTime = endTime;
      event.registrationDeadline = registrationDeadline;
      event.capacity = nextCapacity;
      event.isCollegeWideExclusive = nextExclusive;

      if (newPosterUrl) {
        previousPosterUrl = event.posterUrl;
        event.posterUrl = newPosterUrl;
      }

      await event.save({ session });

      const activeRegistrations = await Registration.find({
        eventId: event._id,
        status: REGISTRATION_STATUS.REGISTERED,
      })
        .select('studentId')
        .session(session);

      if (activeRegistrations.length > 0) {
        const startStr = formatCollegeDateTime(event.startTime)?.display;
        await Notification.insertMany(
          activeRegistrations.map((reg) => ({
            userId: reg.studentId,
            type: NOTIFICATION_TYPES.EVENT_UPDATED,
            title: 'Event Details Updated',
            message: `"${event.title}" has been updated (Venue: ${venue.name}, Time: ${startStr}).`,
            relatedEntityType: 'event',
            relatedEntityId: event._id,
          })),
          { session }
        );
      }

      await event.populate([
        { path: 'clubId', select: 'name department facultyCoordinatorName' },
        { path: 'venueId', select: 'name building capacity' },
      ]);

      return attachISTFormatting(event);
    });

    if (previousPosterUrl) {
      await removePosterFileIfExists(previousPosterUrl);
    }

    return updated;
  } catch (error) {
    if (newPosterUrl) {
      await removePosterFileIfExists(newPosterUrl);
    }
    throw error;
  }
}

export async function cancelEvent({ eventId, reason, requester }) {
  await ensureBookingLockInitialized();

  return runInTransaction(async (session) => {
    await acquireBookingLock(session);

    const event = await Event.findById(eventId).session(session);
    if (!event) {
      throw new ApiError(404, 'Event not found.', { code: 'EVENT_NOT_FOUND' });
    }

    if (
      requester.role === ROLES.CLUB_ADMIN &&
      event.clubId.toString() !== requester.clubId?.toString()
    ) {
      throw new ApiError(403, 'You can only cancel events belonging to your own club.', {
        code: 'CROSS_CLUB_FORBIDDEN',
      });
    }

    if (event.status === EVENT_STATUS.CANCELLED) {
      throw new ApiError(409, 'Event is already cancelled.', {
        code: 'EVENT_ALREADY_CANCELLED',
      });
    }

    event.status = EVENT_STATUS.CANCELLED;
    event.cancelledAt = new Date();
    event.cancelledBy = requester._id;
    event.cancellationReason = reason.trim();
    await event.save({ session });

    const activeRegistrations = await Registration.find({
      eventId: event._id,
      status: REGISTRATION_STATUS.REGISTERED,
    })
      .select('studentId')
      .session(session);

    if (activeRegistrations.length > 0) {
      await Notification.insertMany(
        activeRegistrations.map((reg) => ({
          userId: reg.studentId,
          type: NOTIFICATION_TYPES.EVENT_CANCELLED,
          title: 'Event Cancelled',
          message: `"${event.title}" has been cancelled. Reason: ${event.cancellationReason}`,
          relatedEntityType: 'event',
          relatedEntityId: event._id,
        })),
        { session }
      );
    }

    await event.populate([
      { path: 'clubId', select: 'name department facultyCoordinatorName' },
      { path: 'venueId', select: 'name building capacity' },
    ]);

    return attachISTFormatting(event);
  });
}

export async function listEvents({ filters = {}, requester }) {
  const queryFilter = {};

  if (requester.role === ROLES.STUDENT) {
    queryFilter.status = EVENT_STATUS.CONFIRMED;
  } else if (filters.status) {
    queryFilter.status = filters.status;
  }

  if (filters.category) {
    queryFilter.category = new RegExp(`^${escapeRegex(filters.category)}$`, 'i');
  }
  if (filters.department) {
    queryFilter.department = new RegExp(`^${escapeRegex(filters.department)}$`, 'i');
  }
  if (filters.clubId) {
    queryFilter.clubId = filters.clubId;
  }
  if (filters.venueId) {
    queryFilter.venueId = filters.venueId;
  }
  if (filters.q) {
    const regex = new RegExp(escapeRegex(filters.q), 'i');
    queryFilter.$or = [{ title: regex }, { description: regex }, { facultyCoordinatorName: regex }];
  }

  if (filters.fromDate || filters.toDate || filters.upcomingOnly) {
    queryFilter.startTime = {};
    if (filters.upcomingOnly) {
      queryFilter.startTime.$gte = new Date();
    }
    if (filters.fromDate) {
      const from = parseCollegeDateTime(filters.fromDate);
      if (!from) throw new ApiError(400, 'Invalid fromDate filter.');
      queryFilter.startTime.$gte = from;
    }
    if (filters.toDate) {
      const to = parseCollegeDateTime(filters.toDate);
      if (!to) throw new ApiError(400, 'Invalid toDate filter.');
      queryFilter.startTime.$lte = to;
    }
  }

  const events = await Event.find(queryFilter)
    .populate('clubId', 'name department facultyCoordinatorName status')
    .populate('venueId', 'name building capacity isActive')
    .sort({ startTime: 1 });

  return events.map(attachISTFormatting);
}

export async function getEventById({ eventId, requester }) {
  const event = await Event.findById(eventId)
    .populate('clubId', 'name department facultyCoordinatorName status')
    .populate('venueId', 'name building capacity isActive')
    .populate('createdBy', 'name email role');

  if (!event) {
    throw new ApiError(404, 'Event not found.', { code: 'EVENT_NOT_FOUND' });
  }

  if (requester.role === ROLES.STUDENT && event.status !== EVENT_STATUS.CONFIRMED) {
    throw new ApiError(404, 'Event not found.', { code: 'EVENT_NOT_FOUND' });
  }

  return attachISTFormatting(event);
}
