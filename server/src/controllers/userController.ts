import { Response } from 'express';
import User from '../models/User';
import { AuthRequest } from '../middleware/authMiddleware';
import { UpdateProfileInput } from '../validation/userSchemas';

/**
 * UserController handles user profile operations
 */
export class UserController {
  /**
   * Get authenticated user's profile
   * Exclude password from response
   */
  async getProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            message: 'Authentication required',
            code: 'UNAUTHORIZED',
          },
        });
        return;
      }

      // Find user and explicitly exclude password
      const user = await User.findById(userId).select('-password');

      if (!user) {
        res.status(404).json({
          success: false,
          error: {
            message: 'User not found',
            code: 'USER_NOT_FOUND',
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          user: {
            id: user._id,
            email: user.email,
            name: user.name,
            role: user.role,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve profile',
          code: 'PROFILE_RETRIEVAL_FAILED',
        },
      });
    }
  }

  /**
   * Update authenticated user's profile
   * Validate input and enforce authorization
   */
  async updateProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      const updates = req.body as UpdateProfileInput;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            message: 'Authentication required',
            code: 'UNAUTHORIZED',
          },
        });
        return;
      }

      // Find user
      const user = await User.findById(userId);

      if (!user) {
        res.status(404).json({
          success: false,
          error: {
            message: 'User not found',
            code: 'USER_NOT_FOUND',
          },
        });
        return;
      }

      // Update allowed fields
      if (updates.name !== undefined) {
        user.name = updates.name;
      }
      if (updates.email !== undefined) {
        // Check if email is already taken by another user
        const existingUser = await User.findOne({ 
          email: updates.email,
          _id: { $ne: userId }
        });
        
        if (existingUser) {
          res.status(400).json({
            success: false,
            error: {
              message: 'Email already in use',
              code: 'EMAIL_IN_USE',
            },
          });
          return;
        }
        
        user.email = updates.email;
      }

      await user.save();

      // Return updated user without password
      res.status(200).json({
        success: true,
        data: {
          user: {
            id: user._id,
            email: user.email,
            name: user.name,
            role: user.role,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to update profile',
          code: 'PROFILE_UPDATE_FAILED',
        },
      });
    }
  }
}

export const userController = new UserController();
