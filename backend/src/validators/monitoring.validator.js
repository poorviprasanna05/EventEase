import { z } from 'zod';
import { EVENT_STATUS } from '../constants/roles.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const monitoringFilterSchema = {
  query: z.object({
    fromDate: z.string().trim().optional(),
    toDate: z.string().trim().optional(),
    clubId: z.string().regex(objectIdRegex, 'Invalid clubId').optional(),
    venueId: z.string().regex(objectIdRegex, 'Invalid venueId').optional(),
    department: z.string().trim().optional(),
    coordinator: z.string().trim().optional(),
    status: z.enum([EVENT_STATUS.CONFIRMED, EVENT_STATUS.CANCELLED]).optional(),
    q: z.string().trim().optional(),
  }),
};
