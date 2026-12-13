import { z } from 'zod';

export const updateMyClubSchema = {
  body: z
    .object({
      description: z.string().trim().min(10).max(1500).optional(),
      contactEmail: z.string().trim().email().optional(),
      facultyCoordinatorName: z.string().trim().min(2).max(100).optional(),
      facultyCoordinatorEmail: z.string().trim().email().optional(),
      logoUrl: z.string().trim().url().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update club information',
    }),
};
