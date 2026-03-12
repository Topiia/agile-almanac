import { Router } from 'express';
import { userController } from '../controllers/userController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { updateProfileSchema } from '../validation/userSchemas';

const router = Router();

/**
 * GET /api/users/profile
 * Get authenticated user's profile
 */
router.get(
  '/profile',
  authMiddleware,
  userController.getProfile.bind(userController)
);

/**
 * PUT /api/users/profile
 * Update authenticated user's profile
 */
router.put(
  '/profile',
  authMiddleware,
  validateMiddleware(updateProfileSchema),
  userController.updateProfile.bind(userController)
);

export default router;
