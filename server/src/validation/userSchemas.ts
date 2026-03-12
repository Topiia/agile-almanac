import { z } from 'zod';

/**
 * Zod schema for profile updates
 * All fields are optional to allow partial updates
 */
export const updateProfileSchema = z.object({
  name: z
    .string()
    .min(1, 'Name cannot be empty')
    .max(100, 'Name must not exceed 100 characters')
    .trim()
    .optional(),
  email: z
    .string()
    .email('Invalid email format')
    .toLowerCase()
    .trim()
    .optional(),
}).refine(
  (data) => data.name !== undefined || data.email !== undefined,
  {
    message: 'At least one field (name or email) must be provided',
  }
);

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
