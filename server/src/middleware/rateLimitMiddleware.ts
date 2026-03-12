import rateLimit from 'express-rate-limit';
import { logSecurityEvent, SecurityEventType } from '../utils/securityLogger';

/**
 * General rate limiting middleware for all API endpoints
 * Limits to 100 requests per 15 minutes per IP address
 */
export const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: {
    success: false,
    error: {
      message: 'Too many requests, please try again later',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  skipSuccessfulRequests: false,
});

/**
 * Rate limiting middleware for authentication endpoints
 * Limits to 5 requests per 15 minutes per IP address
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: {
    success: false,
    error: {
      message: 'Too many authentication attempts, please try again later',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  skipSuccessfulRequests: false, // Count all requests
  handler: (req, res) => {
    // Log rate limit hit
    logSecurityEvent({
      type: SecurityEventType.RATE_LIMIT_HIT,
      message: 'Rate limit exceeded for authentication endpoint',
      ip: req.ip,
      endpoint: req.path,
    });

    res.status(429).json({
      success: false,
      error: {
        message: 'Too many authentication attempts, please try again later',
        code: 'RATE_LIMIT_EXCEEDED',
      },
    });
  },
});
