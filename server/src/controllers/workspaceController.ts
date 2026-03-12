import { Response } from 'express';
import mongoose from 'mongoose';
import Workspace from '../models/Workspace';
import { AuthRequest } from '../middleware/authMiddleware';
import {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
} from '../validation/workspaceSchemas';

/**
 * WorkspaceController handles all workspace-related operations
 */
export class WorkspaceController {
  /**
   * Create a new workspace
   * Associate with authenticated user as owner
   */
  async createWorkspace(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { name, description, members } = req.body as CreateWorkspaceInput;
      const userId = req.user!.userId;

      // Convert member IDs to ObjectIds
      const memberIds = members.map((id) => new mongoose.Types.ObjectId(id));

      // Create new workspace
      const workspace = new Workspace({
        name,
        description,
        owner: new mongoose.Types.ObjectId(userId),
        members: memberIds,
      });

      await workspace.save();

      res.status(201).json({
        success: true,
        data: {
          workspace: {
            _id: workspace._id,
            name: workspace.name,
            description: workspace.description,
            owner: workspace.owner,
            members: workspace.members,
            createdAt: workspace.createdAt,
            updatedAt: workspace.updatedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to create workspace',
          code: 'WORKSPACE_CREATION_FAILED',
        },
      });
    }
  }

  /**
   * Get all workspaces for authenticated user
   * Returns workspaces where user is owner or member
   */
  async getWorkspaces(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Find workspaces where user is owner or member
      const workspaces = await Workspace.find({
        $or: [{ owner: userObjectId }, { members: userObjectId }],
      }).sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        data: {
          workspaces: workspaces.map((workspace) => ({
            _id: workspace._id,
            name: workspace.name,
            description: workspace.description,
            owner: workspace.owner,
            members: workspace.members,
            createdAt: workspace.createdAt,
            updatedAt: workspace.updatedAt,
          })),
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve workspaces',
          code: 'WORKSPACE_RETRIEVAL_FAILED',
        },
      });
    }
  }

  /**
   * Get workspace by ID
   * Requires authorization (user must be owner or member)
   */
  async getWorkspaceById(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.userId;
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Validate workspace ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid workspace ID',
            code: 'INVALID_WORKSPACE_ID',
          },
        });
        return;
      }

      // Find workspace
      const workspace = await Workspace.findById(id);

      if (!workspace) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Workspace not found',
            code: 'WORKSPACE_NOT_FOUND',
          },
        });
        return;
      }

      // Check authorization
      const isOwner = workspace.owner.equals(userObjectId);
      const isMember = workspace.members.some((memberId) =>
        memberId.equals(userObjectId)
      );

      if (!isOwner && !isMember) {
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
          workspace: {
            _id: workspace._id,
            name: workspace.name,
            description: workspace.description,
            owner: workspace.owner,
            members: workspace.members,
            createdAt: workspace.createdAt,
            updatedAt: workspace.updatedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve workspace',
          code: 'WORKSPACE_RETRIEVAL_FAILED',
        },
      });
    }
  }

  /**
   * Update workspace
   * Requires authorization (user must be owner)
   */
  async updateWorkspace(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.userId;
      const userObjectId = new mongoose.Types.ObjectId(userId);
      const updateData = req.body as UpdateWorkspaceInput;

      // Validate workspace ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid workspace ID',
            code: 'INVALID_WORKSPACE_ID',
          },
        });
        return;
      }

      // Find workspace
      const workspace = await Workspace.findById(id);

      if (!workspace) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Workspace not found',
            code: 'WORKSPACE_NOT_FOUND',
          },
        });
        return;
      }

      // Check authorization (only owner can update)
      if (!workspace.owner.equals(userObjectId)) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Only workspace owner can update',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Update fields
      if (updateData.name !== undefined) {
        workspace.name = updateData.name;
      }
      if (updateData.description !== undefined) {
        workspace.description = updateData.description;
      }
      if (updateData.members !== undefined) {
        workspace.members = updateData.members.map(
          (id) => new mongoose.Types.ObjectId(id)
        );
      }

      await workspace.save();

      res.status(200).json({
        success: true,
        data: {
          workspace: {
            _id: workspace._id,
            name: workspace.name,
            description: workspace.description,
            owner: workspace.owner,
            members: workspace.members,
            createdAt: workspace.createdAt,
            updatedAt: workspace.updatedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to update workspace',
          code: 'WORKSPACE_UPDATE_FAILED',
        },
      });
    }
  }

  /**
   * Delete workspace
   * Requires authorization (user must be owner)
   * Cascades deletion to all associated tasks
   */
  async deleteWorkspace(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.userId;
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Validate workspace ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid workspace ID',
            code: 'INVALID_WORKSPACE_ID',
          },
        });
        return;
      }

      // Find workspace
      const workspace = await Workspace.findById(id);

      if (!workspace) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Workspace not found',
            code: 'WORKSPACE_NOT_FOUND',
          },
        });
        return;
      }

      // Check authorization (only owner can delete)
      if (!workspace.owner.equals(userObjectId)) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Only workspace owner can delete',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Delete all tasks associated with this workspace
      // Note: Task model will be created in a future task
      // For now, we'll use a dynamic model reference
      try {
        const Task = mongoose.model('Task');
        await Task.deleteMany({ workspace: workspace._id });
      } catch (error) {
        // Task model doesn't exist yet, skip cascade deletion
      }

      // Delete workspace
      await Workspace.findByIdAndDelete(id);

      res.status(200).json({
        success: true,
        data: {
          message: 'Workspace deleted successfully',
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete workspace',
          code: 'WORKSPACE_DELETION_FAILED',
        },
      });
    }
  }
}

export const workspaceController = new WorkspaceController();
