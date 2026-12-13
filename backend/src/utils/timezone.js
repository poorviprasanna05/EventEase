import { DateTime } from 'luxon';
import { COLLEGE_TIMEZONE, VENUE_BUFFER_MINUTES } from '../constants/roles.js';

/**
 * Parses a Date or date-time string into a true UTC JavaScript Date object.
 * Strings without an explicit offset (e.g. "2026-12-05T10:00") are interpreted
 * in the college timezone (Asia/Kolkata).
 */
export function parseCollegeDateTime(input) {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      return null;
    }
    return new Date(input.getTime());
  }

  if (typeof input !== 'string' || !input.trim()) {
    return null;
  }

  const trimmed = input.trim();
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);

  const dt = hasExplicitZone
    ? DateTime.fromISO(trimmed, { setZone: true })
    : DateTime.fromISO(trimmed, { zone: COLLEGE_TIMEZONE });

  if (!dt.isValid) {
    return null;
  }

  return dt.toUTC().toJSDate();
}

/**
 * Formats a UTC Date into readable Asia/Kolkata time and ISO+05:30 string.
 */
export function formatCollegeDateTime(date) {
  const dt = DateTime.fromJSDate(new Date(date), { zone: 'utc' }).setZone(COLLEGE_TIMEZONE);
  if (!dt.isValid) {
    return null;
  }
  return {
    iso: dt.toISO(),
    display: `${dt.toFormat('dd LLL yyyy, hh:mm a')} IST`,
    timeOnly: `${dt.toFormat('hh:mm a')} IST`,
  };
}

/**
 * Half-open interval [start, end) overlap check.
 * Adjacent intervals like [10:00, 12:00) and [12:00, 14:00) return false.
 */
export function intervalsOverlap(startA, endA, startB, endB) {
  const aStart = new Date(startA).getTime();
  const aEnd = new Date(endA).getTime();
  const bStart = new Date(startB).getTime();
  const bEnd = new Date(endB).getTime();

  return aStart < bEnd && aEnd > bStart;
}

/**
 * Same-venue buffer check: two consecutive events at the same venue must have
 * at least `bufferMinutes` (default 15) between them on both sides.
 */
export function venueIntervalsConflict(
  startA,
  endA,
  startB,
  endB,
  bufferMinutes = VENUE_BUFFER_MINUTES
) {
  const bufferMs = bufferMinutes * 60 * 1000;
  const aStart = new Date(startA).getTime();
  const aEnd = new Date(endA).getTime();
  const bStart = new Date(startB).getTime();
  const bEnd = new Date(endB).getTime();

  return aStart < bEnd + bufferMs && aEnd + bufferMs > bStart;
}
