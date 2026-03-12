import { z } from 'zod';

/**
 * Password complexity validation regex patterns
 */
const PASSWORD_MIN_LENGTH = 10;
const PASSWORD_REGEX = {
  uppercase: /[A-Z]/,
  lowercase: /[a-z]/,
  number: /[0-9]/,
  special: /[^A-Za-z0-9]/,
};

/**
 * Shared password validation schema with complexity requirements
 */
const passwordComplexitySchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(100, 'Password must not exceed 100 characters')
  .regex(PASSWORD_REGEX.uppercase, 'Password must contain at least one uppercase letter')
  .regex(PASSWORD_REGEX.lowercase, 'Password must contain at least one lowercase letter')
  .regex(PASSWORD_REGEX.number, 'Password must contain at least one number')
  .regex(PASSWORD_REGEX.special, 'Password must contain at least one special character');

/**
 * Zod schema for user registration
 */
export const registerSchema = z.object({
  email: z
    .string()
    .email('Invalid email format')
    .min(1, 'Email is required')
    .toLowerCase()
    .trim(),
  password: passwordComplexitySchema,
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must not exceed 100 characters')
    .trim(),
});

/**
 * Zod schema for user login
 */
export const loginSchema = z.object({
  email: z
    .string()
    .email('Invalid email format')
    .min(1, 'Email is required')
    .toLowerCase()
    .trim(),
  password: z
    .string()
    .min(1, 'Password is required'),
});

/**
 * Zod schema for password reset request
 */
export const requestPasswordResetSchema = z.object({
  email: z
    .string()
    .email('Invalid email format')
    .min(1, 'Email is required')
    .toLowerCase()
    .trim(),
});

/**
 * Zod schema for password reset confirmation
 */
export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, 'Reset token is required'),
    newPassword: passwordComplexitySchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
