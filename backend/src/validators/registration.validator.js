import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const eventIdParamSchema = {
  params: z.object({
    eventId: z.string().regex(objectIdRegex, 'Invalid event ID format'),
  }),
};

export const myRegistrationsQuerySchema = {
  query: z.object({
    status: z.enum(['registered', 'cancelled']).optional(),
  }),
};
