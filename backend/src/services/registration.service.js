import {
  EVENT_STATUS,
  NOTIFICATION_TYPES,
  REGISTRATION_STATUS,
  ROLES,
} from '../constants/roles.js';
import { BookingLock } from '../models/BookingLock.js';
import { Event } from '../models/Event.js';
import { Notification } from '../models/Notification.js';
import { Registration } from '../models/Registration.js';
import { ApiError } from '../utils/ApiError.js';
import { formatCollegeDateTime } from '../utils/timezone.js';
import { runInTransaction } from '../utils/transaction.js';

async function ensureStudentLockInitialized(lockId) {
  try {
    await BookingLock.updateOne(
      { _id: lockId },
      { $setOnInsert: { lockVersion: 0 } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }
  }
}

export async function registerForEvent({ studentId, eventId }) {
  const studentLockId = `student_reg_${studentId.toString()}`;
  await ensureStudentLockInitialized(studentLockId);

  return runInTransaction(async (session) => {
    // Serialize simultaneous registrations by the same student to prevent schedule-overlap races
    await BookingLock.findOneAndUpdate(
      { _id: studentLockId },
      { $inc: { lockVersion: 1 } },
      { session, new: true }
    );

    const event = await Event.findById(eventId)
      .populate('venueId', 'name building')
      .populate('clubId', 'name')
      .session(session);

    if (!event) {
      throw new ApiError(404, 'Event not found.', { code: 'EVENT_NOT_FOUND' });
    }

    if (event.status !== EVENT_STATUS.CONFIRMED) {
      throw new ApiError(409, 'Cannot register for a cancelled event.', {
        code: 'EVENT_CANCELLED',
      });
    }

    const now = new Date();
    const effectiveDeadline = event.registrationDeadline || event.startTime;
    if (now > effectiveDeadline) {
      throw new ApiError(409, 'Registration deadline for this event has passed.', {
        code: 'REGISTRATION_DEADLINE_PASSED',
      });
    }

    if (now >= event.endTime) {
      throw new ApiError(409, 'This event has already ended.', {
        code: 'EVENT_ALREADY_ENDED',
      });
    }

    const existingReg = await Registration.findOne({ studentId, eventId }).session(session);
    if (existingReg && existingReg.status === REGISTRATION_STATUS.REGISTERED) {
      throw new ApiError(409, 'You are already registered for this event.', {
        code: 'ALREADY_REGISTERED',
      });
    }

    // Check personal schedule overlap against student's other active confirmed event registrations
    const activeRegistrations = await Registration.find({
      studentId,
      eventId: { $ne: event._id },
      status: REGISTRATION_STATUS.REGISTERED,
    })
      .select('eventId')
      .session(session);

    if (activeRegistrations.length > 0) {
      const registeredEventIds = activeRegistrations.map((r) => r.eventId);
      const overlappingEvent = await Event.findOne({
        _id: { $in: registeredEventIds },
        status: EVENT_STATUS.CONFIRMED,
        startTime: { $lt: event.endTime },
        endTime: { $gt: event.startTime },
      })
        .select('title startTime endTime')
        .session(session);

      if (overlappingEvent) {
        const overlapStart = formatCollegeDateTime(overlappingEvent.startTime)?.display;
        const overlapEnd = formatCollegeDateTime(overlappingEvent.endTime)?.timeOnly;
        throw new ApiError(
          409,
          `Schedule conflict: this event overlaps with your registered event "${overlappingEvent.title}" (${overlapStart} – ${overlapEnd}).`,
          {
            code: 'STUDENT_SCHEDULE_CONFLICT',
            details: {
              conflictingEvent: {
                id: overlappingEvent._id,
                title: overlappingEvent.title,
                startTimeIST: overlapStart,
                endTimeIST: overlapEnd,
              },
            },
          }
        );
      }
    }

    // Atomic capacity guard & increment inside transaction
    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: event._id,
        status: EVENT_STATUS.CONFIRMED,
        $expr: { $lt: ['$registeredCount', '$capacity'] },
      },
      { $inc: { registeredCount: 1 } },
      { new: true, session }
    );

    if (!updatedEvent) {
      throw new ApiError(409, 'This event is already at full capacity.', {
        code: 'EVENT_FULL',
      });
    }

    let registration;
    if (existingReg) {
      existingReg.status = REGISTRATION_STATUS.REGISTERED;
      existingReg.registeredAt = now;
      existingReg.cancelledAt = undefined;
      await existingReg.save({ session });
      registration = existingReg;
    } else {
      [registration] = await Registration.create(
        [
          {
            eventId: event._id,
            studentId,
            status: REGISTRATION_STATUS.REGISTERED,
            registeredAt: now,
          },
        ],
        { session }
      );
    }

    const startStr = formatCollegeDateTime(event.startTime)?.display;
    await Notification.create(
      [
        {
          userId: studentId,
          type: NOTIFICATION_TYPES.REGISTRATION_CONFIRMED,
          title: 'Registration Confirmed',
          message: `You are registered for "${event.title}" at ${event.venueId?.name || 'the venue'} on ${startStr}.`,
          relatedEntityType: 'event',
          relatedEntityId: event._id,
        },
      ],
      { session }
    );

    return {
      registration,
      registeredCount: updatedEvent.registeredCount,
      remainingSeats: updatedEvent.capacity - updatedEvent.registeredCount,
    };
  });
}

export async function cancelRegistration({ studentId, eventId }) {
  return runInTransaction(async (session) => {
    const registration = await Registration.findOne({
      studentId,
      eventId,
      status: REGISTRATION_STATUS.REGISTERED,
    }).session(session);

    if (!registration) {
      throw new ApiError(404, 'Active registration not found for this event.', {
        code: 'REGISTRATION_NOT_FOUND',
      });
    }

    const event = await Event.findById(eventId).session(session);
    if (!event) {
      throw new ApiError(404, 'Event not found.', { code: 'EVENT_NOT_FOUND' });
    }

    registration.status = REGISTRATION_STATUS.CANCELLED;
    registration.cancelledAt = new Date();
    await registration.save({ session });

    const updatedEvent = await Event.findOneAndUpdate(
      { _id: eventId, registeredCount: { $gt: 0 } },
      { $inc: { registeredCount: -1 } },
      { new: true, session }
    );

    await Notification.create(
      [
        {
          userId: studentId,
          type: NOTIFICATION_TYPES.REGISTRATION_CANCELLED,
          title: 'Registration Cancelled',
          message: `Your registration for "${event.title}" has been cancelled.`,
          relatedEntityType: 'event',
          relatedEntityId: event._id,
        },
      ],
      { session }
    );

    return {
      registration,
      registeredCount: updatedEvent ? updatedEvent.registeredCount : event.registeredCount,
    };
  });
}

export async function listMyRegistrations({ studentId, status }) {
  const filter = { studentId };
  if (status) {
    filter.status = status;
  }

  const registrations = await Registration.find(filter)
    .populate({
      path: 'eventId',
      populate: [
        { path: 'clubId', select: 'name department' },
        { path: 'venueId', select: 'name building capacity' },
      ],
    })
    .sort({ registeredAt: -1 });

  return registrations.map((reg) => {
    const obj = reg.toObject();
    if (obj.eventId) {
      obj.eventId.startTimeIST = formatCollegeDateTime(obj.eventId.startTime)?.display;
      obj.eventId.endTimeIST = formatCollegeDateTime(obj.eventId.endTime)?.display;
    }
    return obj;
  });
}

export async function listEventParticipants({ eventId, requester }) {
  const event = await Event.findById(eventId).select('title clubId capacity registeredCount status');
  if (!event) {
    throw new ApiError(404, 'Event not found.', { code: 'EVENT_NOT_FOUND' });
  }

  if (
    requester.role === ROLES.CLUB_ADMIN &&
    event.clubId.toString() !== requester.clubId?.toString()
  ) {
    throw new ApiError(403, 'You can only view registrations for your own club events.', {
      code: 'CROSS_CLUB_FORBIDDEN',
    });
  }

  const participants = await Registration.find({
    eventId: event._id,
    status: REGISTRATION_STATUS.REGISTERED,
  })
    .populate('studentId', 'name email usn department')
    .sort({ registeredAt: 1 });

  return {
    event: {
      id: event._id,
      title: event.title,
      capacity: event.capacity,
      registeredCount: event.registeredCount,
      status: event.status,
    },
    participants,
  };
}
