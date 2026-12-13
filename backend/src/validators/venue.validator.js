import { z } from 'zod';
import { VENUE_CATEGORIES } from '../constants/roles.js';
import { objectIdParamSchema } from './admin.validator.js';

export const createVenueSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Venue name is required').max(120),
      category: z.enum(VENUE_CATEGORIES).optional().default('Seminar Hall'),
      building: z.string().trim().min(2, 'Building name is required').max(120),
      capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1'),
      amenities: z.array(z.string().trim().min(1).max(60)).optional().default([]),
      isActive: z.boolean().optional().default(true),
    })
    .strict(),
};

export const updateVenueSchema = {
  params: objectIdParamSchema.params,
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      category: z.enum(VENUE_CATEGORIES).optional(),
      building: z.string().trim().min(2).max(120).optional(),
      capacity: z.coerce.number().int().min(1).optional(),
      amenities: z.array(z.string().trim().min(1).max(60)).optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update venue',
    }),
};
