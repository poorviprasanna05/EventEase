import { z } from 'zod';
import { CLUB_STATUS, MANAGEMENT_ROLES } from '../constants/roles.js';
import { strongPasswordSchema } from '../utils/password.js';

export const objectIdParamSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ID format'),
  }),
};

export const createManagementUserSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name is required').max(100),
      email: z.string().trim().email('Valid email is required'),
      password: strongPasswordSchema,
      role: z.enum(MANAGEMENT_ROLES, {
        errorMap: () => ({ message: 'Role must be one of principal, dean, hod, or dhod' }),
      }),
      department: z.string().trim().min(2).max(80).optional(),
    })
    .strict(),
};

export const updateUserStatusSchema = {
  params: objectIdParamSchema.params,
  body: z
    .object({
      isActive: z.boolean(),
    })
    .strict(),
};

export const updateClubStatusSchema = {
  params: objectIdParamSchema.params,
  body: z
    .object({
      status: z.enum([CLUB_STATUS.APPROVED, CLUB_STATUS.REJECTED, CLUB_STATUS.DEACTIVATED]),
      rejectionReason: z.string().trim().min(3).max(500).optional(),
    })
    .strict()
    .refine(
      (data) => data.status !== CLUB_STATUS.REJECTED || Boolean(data.rejectionReason),
      {
        message: 'A rejection reason is required when rejecting a club',
        path: ['rejectionReason'],
      }
    ),
};

const studentRecordItemSchema = z
  .object({
    usn: z.string().trim().min(4, 'USN is required').max(25),
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    department: z.string().trim().min(2, 'Department is required').max(80),
    semester: z.coerce.number().int().min(1).max(8),
    collegeEmail: z.string().trim().email().optional(),
    isEligible: z.boolean().optional(),
  })
  .strict();

export const createStudentRecordSchema = {
  body: studentRecordItemSchema,
};

export const bulkStudentRecordsSchema = {
  body: z
    .object({
      records: z.array(studentRecordItemSchema).min(1).max(500),
    })
    .strict(),
};

export const updateStudentRecordSchema = {
  params: objectIdParamSchema.params,
  body: z
    .object({
      fullName: z.string().trim().min(2).max(120).optional(),
      department: z.string().trim().min(2).max(80).optional(),
      semester: z.coerce.number().int().min(1).max(8).optional(),
      collegeEmail: z.string().trim().email().optional(),
      isEligible: z.boolean().optional(),
    })
    .strict(),
};
