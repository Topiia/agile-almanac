import { Router } from 'express';
import { authController } from '../controllers/authController';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { authRateLimiter } from '../middleware/rateLimitMiddleware';
import { authMiddleware } from '../middleware/authMiddleware';
import {
  registerSchema,
  loginSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
} from '../validation/authSchemas';

const router = Router();

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post(
  '/register',
  authRateLimiter,
  validateMiddleware(registerSchema),
  authController.register.bind(authController)
);

/**
 * POST /api/auth/login
 * Login user
 */
router.post(
  '/login',
  authRateLimiter,
  validateMiddleware(loginSchema),
  authController.login.bind(authController)
);

/**
 * POST /api/auth/logout
 * Logout user (requires authentication)
 */
router.post(
  '/logout',
  authMiddleware,
  authController.logout.bind(authController)
);

/**
 * POST /api/auth/request-password-reset
 * Request password reset
 */
router.post(
  '/request-password-reset',
  authRateLimiter,
  validateMiddleware(requestPasswordResetSchema),
  authController.requestPasswordReset.bind(authController)
);

/**
 * POST /api/auth/reset-password
 * Reset password with token
 */
router.post(
  '/reset-password',
  authRateLimiter,
  validateMiddleware(resetPasswordSchema),
  authController.resetPassword.bind(authController)
);

export default router;
