import { Router } from 'express';
import { taskController } from '../controllers/taskController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { createTaskSchema, updateTaskSchema } from '../validation/taskSchemas';
import { uploadMiddleware } from '../middleware/uploadMiddleware';

const router = Router();

/**
 * POST /api/workspaces/:workspaceId/tasks
 * Create a new task in a workspace
 */
router.post(
  '/workspaces/:workspaceId/tasks',
  authMiddleware,
  validateMiddleware(createTaskSchema),
  taskController.createTask.bind(taskController)
);

/**
 * GET /api/workspaces/:workspaceId/tasks
 * Get all tasks for a workspace
 */
router.get(
  '/workspaces/:workspaceId/tasks',
  authMiddleware,
  taskController.getTasks.bind(taskController)
);

/**
 * GET /api/tasks/:id
 * Get task by ID
 */
router.get(
  '/tasks/:id',
  authMiddleware,
  taskController.getTaskById.bind(taskController)
);

/**
 * PUT /api/tasks/:id
 * Update task
 */
router.put(
  '/tasks/:id',
  authMiddleware,
  validateMiddleware(updateTaskSchema),
  taskController.updateTask.bind(taskController)
);

/**
 * DELETE /api/tasks/:id
 * Delete task
 */
router.delete(
  '/tasks/:id',
  authMiddleware,
  taskController.deleteTask.bind(taskController)
);

/**
 * POST /api/tasks/:id/upload
 * Upload attachment to task
 */
router.post(
  '/tasks/:id/upload',
  authMiddleware,
  uploadMiddleware.single('file'),
  taskController.uploadAttachment.bind(taskController)
);

export default router;
