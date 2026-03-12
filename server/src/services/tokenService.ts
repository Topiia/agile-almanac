import jwt from 'jsonwebtoken';

export interface TokenPayload {
  userId: string;
  role: string;
}

export interface DecodedToken extends TokenPayload {
  iat: number;
  exp: number;
}

/**
 * Get JWT secret dynamically at runtime
 * This allows test environments to inject custom secrets
 */
const getJWTSecret = (): string => {
  const secret = process.env.JWT_SECRET;

  // Check if secret is missing or using default placeholder
  if (!secret || secret === 'your-secret-key-change-this-in-production') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set to a secure value in production');
    }
    // Fallback for development/test environments
    return 'fallback-secret-key-for-development';
  }

  return secret;
};

const JWT_EXPIRES_IN = '24h';

export const tokenService = {
  /**
   * Generate a JWT token for a user
   * @param userId - The user's ID
   * @param role - The user's role
   * @returns JWT token string
   */
  generateToken(userId: string, role: string): string {
    const payload: TokenPayload = {
      userId,
      role,
    };

    return jwt.sign(payload, getJWTSecret(), {
      expiresIn: JWT_EXPIRES_IN,
    });
  },

  /**
   * Verify and decode a JWT token
   * @param token - The JWT token to verify
   * @returns Decoded token payload
   * @throws Error if token is invalid or expired
   */
  verifyToken(token: string): DecodedToken {
    try {
      const decoded = jwt.verify(token, getJWTSecret()) as DecodedToken;
      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  },
};
