import { z } from 'zod';
import { strongPasswordSchema } from '../utils/password.js';

export const verifyUsnSchema = {
  body: z
    .object({
      usn: z.string().trim().min(4, 'USN must be at least 4 characters').max(25),
    })
    .strict(),
};

export const studentRegisterSchema = {
  body: z
    .object({
      usn: z.string().trim().min(4, 'USN is required').max(25),
      email: z.string().trim().email('Valid email address is required'),
      password: strongPasswordSchema,
      name: z.string().trim().min(2).max(100).optional(),
    })
    .strict(),
};

export const clubRegisterSchema = {
  body: z
    .object({
      coordinatorName: z.string().trim().min(2, 'Coordinator name is required').max(100),
      email: z.string().trim().email('Valid coordinator email is required'),
      password: strongPasswordSchema,
      clubName: z.string().trim().min(2, 'Club name is required').max(120),
      department: z.string().trim().min(2, 'Department is required').max(80),
      description: z.string().trim().min(10, 'Description must be at least 10 characters').max(1500),
      contactEmail: z.string().trim().email('Valid club contact email is required').optional(),
      facultyCoordinatorName: z
        .string()
        .trim()
        .min(2, 'Faculty coordinator name is required')
        .max(100),
      facultyCoordinatorEmail: z
        .string()
        .trim()
        .email('Valid faculty coordinator email is required'),
    })
    .strict(),
};

export const loginSchema = {
  body: z
    .object({
      email: z.string().trim().email('Valid email address is required'),
      password: z.string().min(1, 'Password is required'),
    })
    .strict(),
};
