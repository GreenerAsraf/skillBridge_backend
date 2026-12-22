import { z } from 'zod';

const updateUserByAdminValidationSchema = z.object({
  body: z
    .object({
      status: z.enum(['ACTIVE', 'BLOCKED', 'BANNED']).optional(),
      role: z.enum(['STUDENT', 'TUTOR', 'ADMIN']).optional(),
    })
    .refine((data) => data.status !== undefined || data.role !== undefined, {
      message: 'Either status or role must be provided',
    }),
});

export const userValidationSchema = {
  updateUserByAdminValidationSchema,
};
