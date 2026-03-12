/**
 * Security event types
 */
export enum SecurityEventType {
  FAILED_LOGIN = 'FAILED_LOGIN',
  RATE_LIMIT_HIT = 'RATE_LIMIT_HIT',
  INVALID_TOKEN = 'INVALID_TOKEN',
  UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS',
  NOSQL_INJECTION_ATTEMPT = 'NOSQL_INJECTION_ATTEMPT',
  INVALID_FILE_UPLOAD = 'INVALID_FILE_UPLOAD',
}

/**
 * Security event data
 */
interface SecurityEvent {
  type: SecurityEventType;
  message: string;
  ip?: string;
  userId?: string;
  email?: string;
  endpoint?: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

/**
 * Log security events
 * In production, this would send to a logging service (e.g., Winston, CloudWatch)
 */
export const logSecurityEvent = (event: Omit<SecurityEvent, 'timestamp'>): void => {
  const securityEvent: SecurityEvent = {
    ...event,
    timestamp: new Date(),
  };

  // In test environment, don't log to console
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  // Log to console (in production, this would go to a proper logging service)
  console.warn('[SECURITY EVENT]', JSON.stringify(securityEvent, null, 2));
};
