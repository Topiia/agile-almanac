import { Router } from 'express';
import { workspaceController } from '../controllers/workspaceController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateMiddleware } from '../middleware/validateMiddleware';
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
} from '../validation/workspaceSchemas';

const router = Router();

/**
 * POST /api/workspaces
 * Create a new workspace
 */
router.post(
  '/',
  authMiddleware,
  validateMiddleware(createWorkspaceSchema),
  workspaceController.createWorkspace.bind(workspaceController)
);

/**
 * GET /api/workspaces
 * Get all workspaces for authenticated user
 */
router.get(
  '/',
  authMiddleware,
  workspaceController.getWorkspaces.bind(workspaceController)
);

/**
 * GET /api/workspaces/:id
 * Get workspace by ID
 */
router.get(
  '/:id',
  authMiddleware,
  workspaceController.getWorkspaceById.bind(workspaceController)
);

/**
 * PUT /api/workspaces/:id
 * Update workspace
 */
router.put(
  '/:id',
  authMiddleware,
  validateMiddleware(updateWorkspaceSchema),
  workspaceController.updateWorkspace.bind(workspaceController)
);

/**
 * DELETE /api/workspaces/:id
 * Delete workspace
 */
router.delete(
  '/:id',
  authMiddleware,
  workspaceController.deleteWorkspace.bind(workspaceController)
);

export default router;
