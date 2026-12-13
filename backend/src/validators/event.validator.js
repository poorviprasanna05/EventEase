import { z } from 'zod';
import { EVENT_STATUS } from '../constants/roles.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const booleanFromInput = z.preprocess((val) => {
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true') return true;
    if (lower === 'false') return false;
  }
  return val;
}, z.boolean());

export const eventIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid event ID format'),
  }),
};

export const createEventSchema = {
  body: z
    .object({
      title: z.string().trim().min(3, 'Event title must be at least 3 characters').max(160),
      description: z
        .string()
        .trim()
        .min(10, 'Event description must be at least 10 characters')
        .max(3000),
      category: z.string().trim().min(2, 'Event category is required').max(60),
      department: z.string().trim().min(2, 'Department is required').max(80).optional(),
      clubId: z.string().regex(objectIdRegex, 'Invalid club ID format').optional(),
      venueId: z.string().regex(objectIdRegex, 'Valid venue ID is required'),
      facultyCoordinatorName: z.string().trim().min(2).max(100).optional(),
      startTime: z.string().trim().min(1, 'Start time is required'),
      endTime: z.string().trim().min(1, 'End time is required'),
      registrationDeadline: z.string().trim().optional(),
      capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1'),
      isCollegeWideExclusive: booleanFromInput.optional().default(false),
    })
    .strict(),
};

export const updateEventSchema = {
  params: eventIdParamSchema.params,
  body: z
    .object({
      title: z.string().trim().min(3).max(160).optional(),
      description: z.string().trim().min(10).max(3000).optional(),
      category: z.string().trim().min(2).max(60).optional(),
      department: z.string().trim().min(2).max(80).optional(),
      venueId: z.string().regex(objectIdRegex, 'Invalid venue ID format').optional(),
      facultyCoordinatorName: z.string().trim().min(2).max(100).optional(),
      startTime: z.string().trim().min(1).optional(),
      endTime: z.string().trim().min(1).optional(),
      registrationDeadline: z.string().trim().optional(),
      capacity: z.coerce.number().int().min(1).optional(),
      isCollegeWideExclusive: booleanFromInput.optional(),
    })
    .strict(),
};

export const cancelEventSchema = {
  params: eventIdParamSchema.params,
  body: z
    .object({
      reason: z.string().trim().min(3, 'Please provide a cancellation reason').max(500),
    })
    .strict(),
};

export const checkAvailabilitySchema = {
  query: z.object({
    venueId: z.string().regex(objectIdRegex, 'Valid venue ID is required'),
    startTime: z.string().trim().min(1, 'startTime is required'),
    endTime: z.string().trim().min(1, 'endTime is required'),
    isCollegeWideExclusive: booleanFromInput.optional().default(false),
    excludeEventId: z.string().regex(objectIdRegex, 'Invalid excludeEventId').optional(),
  }),
};

export const listEventsQuerySchema = {
  query: z.object({
    q: z.string().trim().optional(),
    category: z.string().trim().optional(),
    department: z.string().trim().optional(),
    clubId: z.string().regex(objectIdRegex, 'Invalid clubId').optional(),
    venueId: z.string().regex(objectIdRegex, 'Invalid venueId').optional(),
    status: z.enum([EVENT_STATUS.CONFIRMED, EVENT_STATUS.CANCELLED]).optional(),
    fromDate: z.string().trim().optional(),
    toDate: z.string().trim().optional(),
    upcomingOnly: booleanFromInput.optional(),
  }),
};
