/**
 * List of sensitive fields that should never be exposed in API responses
 */
const SENSITIVE_FIELDS = [
  'password',
  'passwordHash',
  '__v',
  'JWT_SECRET',
  'DB_URI',
  'token', // reset tokens, not auth tokens
  'resetToken',
];

/**
 * Recursively exclude sensitive fields from an object or array
 * @param data - The data to sanitize
 * @returns Sanitized data without sensitive fields
 */
export const excludeSensitiveFields = (data: any): any => {
  if (data === null || data === undefined) {
    return data;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map(excludeSensitiveFields);
  }

  // Handle objects
  if (typeof data === 'object') {
    // Handle Mongoose documents
    const obj = data.toObject ? data.toObject() : data;
    
    const sanitized: any = {};
    for (const key in obj) {
      // Skip sensitive fields
      if (SENSITIVE_FIELDS.includes(key)) {
        continue;
      }
      
      // Recursively sanitize nested objects
      sanitized[key] = excludeSensitiveFields(obj[key]);
    }
    return sanitized;
  }

  // Return primitive values as-is
  return data;
};

/**
 * Check if data contains any sensitive fields
 * @param data - The data to check
 * @returns True if sensitive fields are found
 */
export const containsSensitiveFields = (data: any): boolean => {
  if (data === null || data === undefined) {
    return false;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.some(containsSensitiveFields);
  }

  // Handle objects
  if (typeof data === 'object') {
    const obj = data.toObject ? data.toObject() : data;
    
    for (const key in obj) {
      // Check if key is sensitive
      if (SENSITIVE_FIELDS.includes(key)) {
        return true;
      }
      
      // Recursively check nested objects
      if (containsSensitiveFields(obj[key])) {
        return true;
      }
    }
  }

  return false;
};
