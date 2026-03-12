import { Request, Response, NextFunction } from 'express';
import { tokenService } from '../services/tokenService';
import User from '../models/User';
import { logSecurityEvent, SecurityEventType } from '../utils/securityLogger';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
  };
}

/**
 * Middleware to verify JWT tokens and attach user to request
 */
export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logSecurityEvent({
        type: SecurityEventType.UNAUTHORIZED_ACCESS,
        message: 'Missing or invalid authorization header',
        ip: req.ip,
        endpoint: req.path,
      });

      res.status(401).json({
        success: false,
        error: {
          message: 'Authentication required',
          code: 'UNAUTHORIZED',
        },
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify token
    const decoded = tokenService.verifyToken(token);

    // Verify user still exists
    const user = await User.findById(decoded.userId);
    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          message: 'User not found',
          code: 'UNAUTHORIZED',
        },
      });
      return;
    }

    // Attach user data to request
    req.user = {
      userId: decoded.userId,
      role: decoded.role,
    };

    next();
  } catch (error) {
    logSecurityEvent({
      type: SecurityEventType.INVALID_TOKEN,
      message: 'Invalid or expired JWT token',
      ip: req.ip,
      endpoint: req.path,
    });

    res.status(401).json({
      success: false,
      error: {
        message: 'Invalid or expired token',
        code: 'UNAUTHORIZED',
      },
    });
  }
};
