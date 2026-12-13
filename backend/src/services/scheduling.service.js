import {
  EVENT_STATUS,
  MAX_CONCURRENT_EVENTS,
  VENUE_BUFFER_MINUTES,
} from '../constants/roles.js';
import { Event } from '../models/Event.js';
import { formatCollegeDateTime } from '../utils/timezone.js';

const BUFFER_MS = VENUE_BUFFER_MINUTES * 60 * 1000;
const DEFAULT_MAX_SEARCH_DAYS = 30;

export const MAX_CONCURRENT_MESSAGE =
  'Maximum event capacity reached! Two events are already scheduled during this time slot. Please select another time slot.';
export const NO_SUITABLE_SLOT_MESSAGE =
  'No suitable time slot is currently available. Please try another date or time.';

function formatConflictingEvent(event) {
  return {
    id: event._id,
    title: event.title,
    venue: event.venueId?.name || event.venueId,
    club: event.clubId?.name || event.clubId,
    isCollegeWideExclusive: Boolean(event.isCollegeWideExclusive),
    startTime: event.startTime,
    endTime: event.endTime,
    startTimeIST: formatCollegeDateTime(event.startTime)?.display,
    endTimeIST: formatCollegeDateTime(event.endTime)?.display,
  };
}

/**
 * Computes the peak number of simultaneous events at any instant inside [reqStartMs, reqEndMs).
 * Uses half-open intervals [start, end), processing endings (-1) before starts (+1) at equal timestamps.
 */
function computeGlobalConcurrencyPeak(events, reqStartMs, reqEndMs) {
  const points = [];
  for (const ev of events) {
    const clipStart = Math.max(ev.startTime.getTime(), reqStartMs);
    const clipEnd = Math.min(ev.endTime.getTime(), reqEndMs);
    if (clipStart < clipEnd) {
      points.push({ time: clipStart, delta: 1 });
      points.push({ time: clipEnd, delta: -1 });
    }
  }

  points.sort((a, b) => a.time - b.time || a.delta - b.delta);

  let active = 0;
  let peak = 0;
  let peakStart = null;

  for (const pt of points) {
    active += pt.delta;
    if (active > peak) {
      peak = active;
      peakStart = pt.time;
    }
  }

  return { peak, peakStart };
}

/**
 * Returns maximal intervals [blockStart, blockEnd) where at least MAX_CONCURRENT_EVENTS
 * confirmed events are simultaneously active across the college.
 */
function buildGlobalFullIntervals(events, minTimeMs) {
  const points = [];
  for (const ev of events) {
    const s = ev.startTime.getTime();
    const e = ev.endTime.getTime();
    if (e > minTimeMs && s < e) {
      points.push({ time: s, delta: 1 });
      points.push({ time: e, delta: -1 });
    }
  }

  points.sort((a, b) => a.time - b.time || a.delta - b.delta);

  const fullIntervals = [];
  let active = 0;
  let fullStart = null;
  let i = 0;

  while (i < points.length) {
    const currentTime = points[i].time;
    while (i < points.length && points[i].time === currentTime) {
      active += points[i].delta;
      i += 1;
    }

    if (active >= MAX_CONCURRENT_EVENTS && fullStart === null) {
      fullStart = currentTime;
    } else if (active < MAX_CONCURRENT_EVENTS && fullStart !== null) {
      fullIntervals.push({ blockStart: fullStart, blockEnd: currentTime });
      fullStart = null;
    }
  }

  return fullIntervals;
}

/**
 * Computes the earliest conflict-free slot starting at or after `desiredStart`
 * with duration `durationMs`, satisfying:
 * 1. Global maximum of MAX_CONCURRENT_EVENTS (2) simultaneous events across all venues.
 * 2. Same-venue 15-minute preparation buffer.
 * 3. College-wide exclusive scheduling restrictions.
 * Returns null if no suitable slot exists within `maxSearchDays`.
 */
export async function findEarliestAvailableSlot({
  venueId,
  desiredStart,
  durationMs,
  isCollegeWideExclusive = false,
  excludeEventId = null,
  session = null,
  maxSearchDays = DEFAULT_MAX_SEARCH_DAYS,
}) {
  const desiredStartMs = desiredStart.getTime();
  const baseFilter = {
    status: EVENT_STATUS.CONFIRMED,
    endTime: { $gt: new Date(desiredStartMs - BUFFER_MS) },
  };
  if (excludeEventId) {
    baseFilter._id = { $ne: excludeEventId };
  }

  const query = Event.find(baseFilter)
    .select('venueId startTime endTime isCollegeWideExclusive')
    .sort({ startTime: 1 });
  if (session) {
    query.session(session);
  }

  const allConfirmedEvents = await query;
  const forbiddenIntervals = [];

  for (const ev of allConfirmedEvents) {
    const evStart = ev.startTime.getTime();
    const evEnd = ev.endTime.getTime();
    const isSameVenue = ev.venueId.toString() === venueId.toString();

    if (isSameVenue) {
      forbiddenIntervals.push({
        blockStart: evStart - BUFFER_MS,
        blockEnd: evEnd + BUFFER_MS,
      });
    } else if (isCollegeWideExclusive || ev.isCollegeWideExclusive) {
      forbiddenIntervals.push({
        blockStart: evStart,
        blockEnd: evEnd,
      });
    }
  }

  if (!isCollegeWideExclusive) {
    forbiddenIntervals.push(...buildGlobalFullIntervals(allConfirmedEvents, desiredStartMs));
  }

  forbiddenIntervals.sort((a, b) => a.blockStart - b.blockStart || a.blockEnd - b.blockEnd);

  let candidateStart = desiredStartMs;
  for (const { blockStart, blockEnd } of forbiddenIntervals) {
    const candidateEnd = candidateStart + durationMs;
    if (candidateEnd <= blockStart) {
      break;
    }
    if (candidateStart < blockEnd) {
      candidateStart = blockEnd;
    }
  }

  const horizonEndMs = desiredStartMs + maxSearchDays * 24 * 60 * 60 * 1000;
  if (candidateStart + durationMs > horizonEndMs) {
    return null;
  }

  const suggestedStart = new Date(candidateStart);
  const suggestedEnd = new Date(candidateStart + durationMs);

  return {
    startTime: suggestedStart.toISOString(),
    endTime: suggestedEnd.toISOString(),
    startTimeIST: formatCollegeDateTime(suggestedStart)?.display,
    endTimeIST: formatCollegeDateTime(suggestedEnd)?.display,
  };
}

/**
 * Checks whether `[startTime, endTime)` is valid and conflict-free at `venueId`.
 * - Same venue requires a 15-minute preparation buffer on both sides.
 * - College-wide exclusive events block overlapping events across all venues.
 * - Across the entire college, at most MAX_CONCURRENT_EVENTS (2) confirmed events may overlap at any instant.
 * - Cancelled events never block availability or count toward capacity.
 */
export async function checkSchedulingAvailability({
  venueId,
  startTime,
  endTime,
  isCollegeWideExclusive = false,
  excludeEventId = null,
  session = null,
  maxSearchDays = DEFAULT_MAX_SEARCH_DAYS,
}) {
  const startMs = startTime.getTime();
  const endMs = endTime.getTime();
  const excludeClause = excludeEventId ? { _id: { $ne: excludeEventId } } : {};

  // 1. Same-venue conflict & 15-minute preparation buffer check
  const sameVenueQuery = Event.findOne({
    ...excludeClause,
    venueId,
    status: EVENT_STATUS.CONFIRMED,
    startTime: { $lt: new Date(endMs + BUFFER_MS) },
    endTime: { $gt: new Date(startMs - BUFFER_MS) },
  })
    .populate('venueId', 'name')
    .populate('clubId', 'name')
    .sort({ startTime: 1 });
  if (session) sameVenueQuery.session(session);

  const sameVenueConflict = await sameVenueQuery;

  if (sameVenueConflict) {
    const suggestedSlot = await findEarliestAvailableSlot({
      venueId,
      desiredStart: startTime,
      durationMs: endMs - startMs,
      isCollegeWideExclusive,
      excludeEventId,
      session,
      maxSearchDays,
    });

    const conflictStartMs = sameVenueConflict.startTime.getTime();
    const conflictEndMs = sameVenueConflict.endTime.getTime();
    const isDirectOverlap = startMs < conflictEndMs && endMs > conflictStartMs;

    const reason = isDirectOverlap
      ? `Venue "${sameVenueConflict.venueId?.name || 'selected venue'}" is already booked by "${sameVenueConflict.title}" (${formatCollegeDateTime(sameVenueConflict.startTime)?.timeOnly} – ${formatCollegeDateTime(sameVenueConflict.endTime)?.timeOnly}).`
      : `Venue "${sameVenueConflict.venueId?.name || 'selected venue'}" requires a ${VENUE_BUFFER_MINUTES}-minute preparation buffer around "${sameVenueConflict.title}" (${formatCollegeDateTime(sameVenueConflict.startTime)?.timeOnly} – ${formatCollegeDateTime(sameVenueConflict.endTime)?.timeOnly}).`;

    return {
      available: false,
      conflictType: isDirectOverlap ? 'VENUE_OVERLAP' : 'VENUE_BUFFER_VIOLATION',
      reason,
      conflictingEvent: formatConflictingEvent(sameVenueConflict),
      suggestedSlot,
      noSlotMessage: suggestedSlot ? null : NO_SUITABLE_SLOT_MESSAGE,
    };
  }

  // 2. College-wide exclusive conflict check across all other venues
  const otherVenueFilter = {
    ...excludeClause,
    venueId: { $ne: venueId },
    status: EVENT_STATUS.CONFIRMED,
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };

  if (!isCollegeWideExclusive) {
    otherVenueFilter.isCollegeWideExclusive = true;
  }

  const exclusiveQuery = Event.findOne(otherVenueFilter)
    .populate('venueId', 'name')
    .populate('clubId', 'name')
    .sort({ startTime: 1 });
  if (session) exclusiveQuery.session(session);

  const exclusiveConflict = await exclusiveQuery;

  if (exclusiveConflict) {
    const suggestedSlot = await findEarliestAvailableSlot({
      venueId,
      desiredStart: startTime,
      durationMs: endMs - startMs,
      isCollegeWideExclusive,
      excludeEventId,
      session,
      maxSearchDays,
    });

    const reason = isCollegeWideExclusive
      ? `Cannot schedule a college-wide exclusive event because "${exclusiveConflict.title}" is already confirmed at "${exclusiveConflict.venueId?.name}" during this time.`
      : `Cannot schedule during this slot because a college-wide exclusive event "${exclusiveConflict.title}" is confirmed at "${exclusiveConflict.venueId?.name}" (${formatCollegeDateTime(exclusiveConflict.startTime)?.timeOnly} – ${formatCollegeDateTime(exclusiveConflict.endTime)?.timeOnly}).`;

    return {
      available: false,
      conflictType: 'COLLEGE_WIDE_EXCLUSIVE_CONFLICT',
      reason,
      conflictingEvent: formatConflictingEvent(exclusiveConflict),
      suggestedSlot,
      noSlotMessage: suggestedSlot ? null : NO_SUITABLE_SLOT_MESSAGE,
    };
  }

  // 3. Global maximum of 2 simultaneous confirmed events across ALL college venues
  const globalOverlapQuery = Event.find({
    ...excludeClause,
    status: EVENT_STATUS.CONFIRMED,
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  })
    .populate('venueId', 'name')
    .populate('clubId', 'name')
    .sort({ startTime: 1 });
  if (session) globalOverlapQuery.session(session);

  const overlappingEvents = await globalOverlapQuery;
  const { peak, peakStart } = computeGlobalConcurrencyPeak(overlappingEvents, startMs, endMs);

  if (peak >= MAX_CONCURRENT_EVENTS) {
    const suggestedSlot = await findEarliestAvailableSlot({
      venueId,
      desiredStart: startTime,
      durationMs: endMs - startMs,
      isCollegeWideExclusive,
      excludeEventId,
      session,
      maxSearchDays,
    });

    const peakEvents = overlappingEvents
      .filter((ev) => ev.startTime.getTime() <= peakStart && ev.endTime.getTime() > peakStart)
      .slice(0, MAX_CONCURRENT_EVENTS)
      .map(formatConflictingEvent);

    return {
      available: false,
      conflictType: 'MAX_CONCURRENT_EVENTS_REACHED',
      reason: MAX_CONCURRENT_MESSAGE,
      conflictingEvent: peakEvents[0] || null,
      conflictingEvents: peakEvents,
      suggestedSlot,
      noSlotMessage: suggestedSlot ? null : NO_SUITABLE_SLOT_MESSAGE,
    };
  }

  return { available: true };
}
