import { Response } from 'express';
import mongoose from 'mongoose';
import Task from '../models/Task';
import Workspace from '../models/Workspace';
import { AuthRequest } from '../middleware/authMiddleware';
import { CreateTaskInput, UpdateTaskInput } from '../validation/taskSchemas';
import { emitTaskUpdate } from '../services/socketService';

/**
 * TaskController handles all task-related operations
 */
export class TaskController {
  /**
   * Helper method to check if user has access to workspace
   */
  private async checkWorkspaceAccess(
    workspaceId: mongoose.Types.ObjectId,
    userId: mongoose.Types.ObjectId
  ): Promise<boolean> {
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return false;
    }

    const isOwner = workspace.owner.equals(userId);
    const isMember = workspace.members.some((memberId) =>
      memberId.equals(userId)
    );

    return isOwner || isMember;
  }

  /**
   * Create a new task
   * Requires workspace authorization
   */
  async createTask(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { title, description, assignedTo, status, dueDate } =
        req.body as CreateTaskInput;
      const userId = req.user!.userId;
      const { workspaceId } = req.params;

      // Validate workspace ID
      if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid workspace ID',
            code: 'INVALID_WORKSPACE_ID',
          },
        });
        return;
      }

      const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Check workspace access
      const hasAccess = await this.checkWorkspaceAccess(
        workspaceObjectId,
        userObjectId
      );

      if (!hasAccess) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied to workspace',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Create task
      const task = new Task({
        workspace: workspaceObjectId,
        title,
        description,
        assignedTo: assignedTo
          ? new mongoose.Types.ObjectId(assignedTo)
          : null,
        status,
        dueDate,
        attachments: [],
        createdBy: userObjectId,
      });

      await task.save();

      res.status(201).json({
        success: true,
        data: {
          task: {
            _id: task._id,
            workspace: task.workspace,
            title: task.title,
            description: task.description,
            assignedTo: task.assignedTo,
            status: task.status,
            dueDate: task.dueDate,
            attachments: task.attachments,
            createdBy: task.createdBy,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt,
          },
        },
      });
    } catch (error) {
      console.error('Task creation error:', error);
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to create task',
          code: 'TASK_CREATION_FAILED',
        },
      });
    }
  }

  /**
   * Get all tasks for a workspace
   * Requires workspace authorization
   */
  async getTasks(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { workspaceId } = req.params;

      // Validate workspace ID
      if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid workspace ID',
            code: 'INVALID_WORKSPACE_ID',
          },
        });
        return;
      }

      const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Check workspace access
      const hasAccess = await this.checkWorkspaceAccess(
        workspaceObjectId,
        userObjectId
      );

      if (!hasAccess) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied to workspace',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Get tasks for workspace
      const tasks = await Task.find({ workspace: workspaceObjectId }).sort({
        createdAt: -1,
      });

      res.status(200).json({
        success: true,
        data: {
          tasks: tasks.map((task) => ({
            _id: task._id,
            workspace: task.workspace,
            title: task.title,
            description: task.description,
            assignedTo: task.assignedTo,
            status: task.status,
            dueDate: task.dueDate,
            attachments: task.attachments,
            createdBy: task.createdBy,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt,
          })),
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve tasks',
          code: 'TASK_RETRIEVAL_FAILED',
        },
      });
    }
  }

  /**
   * Get task by ID
   * Requires workspace authorization
   */
  async getTaskById(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.userId;
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Validate task ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid task ID',
            code: 'INVALID_TASK_ID',
          },
        });
        return;
      }

      // Find task
      const task = await Task.findById(id);

      if (!task) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Task not found',
            code: 'TASK_NOT_FOUND',
          },
        });
        return;
      }

      // Check workspace access
      const hasAccess = await this.checkWorkspaceAccess(
        task.workspace,
        userObjectId
      );

      if (!hasAccess) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          task: {
            _id: task._id,
            workspace: task.workspace,
            title: task.title,
            description: task.description,
            assignedTo: task.assignedTo,
            status: task.status,
            dueDate: task.dueDate,
            attachments: task.attachments,
            createdBy: task.createdBy,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve task',
          code: 'TASK_RETRIEVAL_FAILED',
        },
      });
    }
  }

  /**
   * Update task
   * Requires workspace authorization
   */
  async updateTask(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.userId;
      const userObjectId = new mongoose.Types.ObjectId(userId);
      const updateData = req.body as UpdateTaskInput;

      // Validate task ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid task ID',
            code: 'INVALID_TASK_ID',
          },
        });
        return;
      }

      // Find task
      const task = await Task.findById(id);

      if (!task) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Task not found',
            code: 'TASK_NOT_FOUND',
          },
        });
        return;
      }

      // Check workspace access
      const hasAccess = await this.checkWorkspaceAccess(
        task.workspace,
        userObjectId
      );

      if (!hasAccess) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Update fields
      if (updateData.title !== undefined) {
        task.title = updateData.title;
      }
      if (updateData.description !== undefined) {
        task.description = updateData.description;
      }
      if (updateData.assignedTo !== undefined) {
        task.assignedTo = updateData.assignedTo
          ? new mongoose.Types.ObjectId(updateData.assignedTo)
          : null;
      }
      if (updateData.status !== undefined) {
        task.status = updateData.status;
      }
      if (updateData.dueDate !== undefined) {
        task.dueDate = updateData.dueDate;
      }

      await task.save();

      // Emit real-time update to workspace
      try {
        emitTaskUpdate(task.workspace.toString(), task);
      } catch (error) {
        console.warn('Failed to emit task update via WebSocket:', error);
      }

      res.status(200).json({
        success: true,
        data: {
          task: {
            _id: task._id,
            workspace: task.workspace,
            title: task.title,
            description: task.description,
            assignedTo: task.assignedTo,
            status: task.status,
            dueDate: task.dueDate,
            attachments: task.attachments,
            createdBy: task.createdBy,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to update task',
          code: 'TASK_UPDATE_FAILED',
        },
      });
    }
  }

  /**
   * Delete task
   * Requires workspace authorization
   */
  async deleteTask(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.userId;
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Validate task ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid task ID',
            code: 'INVALID_TASK_ID',
          },
        });
        return;
      }

      // Find task
      const task = await Task.findById(id);

      if (!task) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Task not found',
            code: 'TASK_NOT_FOUND',
          },
        });
        return;
      }

      // Check workspace access
      const hasAccess = await this.checkWorkspaceAccess(
        task.workspace,
        userObjectId
      );

      if (!hasAccess) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Delete task
      await Task.findByIdAndDelete(id);

      res.status(200).json({
        success: true,
        data: {
          message: 'Task deleted successfully',
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete task',
          code: 'TASK_DELETION_FAILED',
        },
      });
    }
  }

  /**
   * Upload attachment to task
   * Requires workspace authorization
   */
  async uploadAttachment(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.userId;
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Check if file was uploaded
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: {
            message: 'No file uploaded',
            code: 'NO_FILE_UPLOADED',
          },
        });
        return;
      }

      // Validate task ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid task ID',
            code: 'INVALID_TASK_ID',
          },
        });
        return;
      }

      // Find task
      const task = await Task.findById(id);

      if (!task) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Task not found',
            code: 'TASK_NOT_FOUND',
          },
        });
        return;
      }

      // Check workspace access
      const hasAccess = await this.checkWorkspaceAccess(
        task.workspace,
        userObjectId
      );

      if (!hasAccess) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Add file path to attachments
      const filePath = `/uploads/${req.file.filename}`;
      task.attachments.push(filePath);
      await task.save();

      res.status(200).json({
        success: true,
        data: {
          task: {
            _id: task._id,
            workspace: task.workspace,
            title: task.title,
            description: task.description,
            assignedTo: task.assignedTo,
            status: task.status,
            dueDate: task.dueDate,
            attachments: task.attachments,
            createdBy: task.createdBy,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to upload attachment',
          code: 'ATTACHMENT_UPLOAD_FAILED',
        },
      });
    }
  }
}

export const taskController = new TaskController();
