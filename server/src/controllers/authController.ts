import { Request, Response } from 'express';
import crypto from 'crypto';
import User from '../models/User';
import PasswordReset from '../models/PasswordReset';
import { tokenService } from '../services/tokenService';
import { emailService } from '../services/emailService';
import { logSecurityEvent, SecurityEventType } from '../utils/securityLogger';
import {
  RegisterInput,
  LoginInput,
  RequestPasswordResetInput,
  ResetPasswordInput,
} from '../validation/authSchemas';

/**
 * AuthController handles all authentication-related operations
 */
export class AuthController {
  /**
   * Register a new user
   * Hash password, create user, return JWT
   */
  async register(req: Request, res: Response): Promise<void> {
    try {
      console.log('[DEBUG] Register called with body:', req.body);
      const { email, password, name } = req.body as RegisterInput;
      console.log('[DEBUG] Extracted fields:', { email, password: password ? '***' : undefined, name });


      // Check if user already exists
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        res.status(400).json({
          success: false,
          error: {
            message: 'User with this email already exists',
            code: 'USER_EXISTS',
          },
        });
        return;
      }

      // Create new user (password will be hashed by pre-save hook)
      const user = new User({
        email,
        password,
        name,
        role: 'user',
      });

      await user.save();

      // Generate JWT token
      const token = tokenService.generateToken(
        user._id.toString(),
        user.role
      );

      res.status(201).json({
        success: true,
        data: {
          token,
          user: {
            _id: user._id,
            email: user.email,
            name: user.name,
            role: user.role,
          },
        },
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to register user',
          code: 'REGISTRATION_FAILED',
        },
      });
    }
  }

  /**
   * Login user
   * Verify credentials, return JWT
   */
  async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body as LoginInput;

      // Find user by email
      const user = await User.findOne({ email });
      if (!user) {
        logSecurityEvent({
          type: SecurityEventType.FAILED_LOGIN,
          message: 'Login attempt with non-existent email',
          ip: req.ip,
          email,
          endpoint: req.path,
        });

        res.status(401).json({
          success: false,
          error: {
            message: 'Invalid credentials',
            code: 'INVALID_CREDENTIALS',
          },
        });
        return;
      }

      // Verify password
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        logSecurityEvent({
          type: SecurityEventType.FAILED_LOGIN,
          message: 'Login attempt with incorrect password',
          ip: req.ip,
          email,
          userId: user._id.toString(),
          endpoint: req.path,
        });

        res.status(401).json({
          success: false,
          error: {
            message: 'Invalid credentials',
            code: 'INVALID_CREDENTIALS',
          },
        });
        return;
      }

      // Generate JWT token
      const token = tokenService.generateToken(
        user._id.toString(),
        user.role
      );

      res.status(200).json({
        success: true,
        data: {
          token,
          user: {
            _id: user._id,
            email: user.email,
            name: user.name,
            role: user.role,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Login failed',
          code: 'LOGIN_FAILED',
        },
      });
    }
  }

  /**
   * Logout user
   * Client-side token clearing (no server-side action needed for stateless JWT)
   */
  async logout(_req: Request, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      data: {
        message: 'Logout successful',
      },
    });
  }

  /**
   * Request password reset
   * Generate token, simulate email
   */
  async requestPasswordReset(req: Request, res: Response): Promise<void> {
    try {
      const { email } = req.body as RequestPasswordResetInput;

      // Find user by email
      const user = await User.findOne({ email });

      // Always return success to prevent email enumeration
      if (!user) {
        res.status(200).json({
          success: true,
          data: {
            message: 'If the email exists, a password reset link has been sent',
          },
        });
        return;
      }

      // Generate secure random token
      const resetToken = crypto.randomBytes(32).toString('hex');

      // Create password reset record
      const passwordReset = new PasswordReset({
        user: user._id,
        token: resetToken,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
        used: false,
      });

      await passwordReset.save();

      // Simulate sending email
      emailService.sendPasswordResetEmail(user.email, resetToken);

      res.status(200).json({
        success: true,
        data: {
          message: 'If the email exists, a password reset link has been sent',
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to process password reset request',
          code: 'PASSWORD_RESET_REQUEST_FAILED',
        },
      });
    }
  }

  /**
   * Reset password
   * Validate token, update password
   */
  async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const { token, newPassword } = req.body as ResetPasswordInput;

      // Find valid reset token
      const passwordReset = await PasswordReset.findOne({
        token,
        used: false,
        expiresAt: { $gt: new Date() },
      });

      if (!passwordReset) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid or expired reset token',
            code: 'INVALID_RESET_TOKEN',
          },
        });
        return;
      }

      // Find user
      const user = await User.findById(passwordReset.user);
      if (!user) {
        res.status(400).json({
          success: false,
          error: {
            message: 'User not found',
            code: 'USER_NOT_FOUND',
          },
        });
        return;
      }

      // Update password (will be hashed by pre-save hook)
      user.password = newPassword;
      await user.save();

      // Mark token as used
      passwordReset.used = true;
      await passwordReset.save();

      res.status(200).json({
        success: true,
        data: {
          message: 'Password reset successful',
        },
      });
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to reset password',
          code: 'PASSWORD_RESET_FAILED',
        },
      });
    }
  }
}

export const authController = new AuthController();
