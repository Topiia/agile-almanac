/**
 * Sanitize input to prevent NoSQL injection attacks
 * Removes or escapes MongoDB operators and special characters
 */
export const sanitizeInput = (input: any): any => {
  if (typeof input === 'string') {
    // Remove MongoDB operators from strings
    return input.replace(/\$/g, '');
  }

  if (Array.isArray(input)) {
    return input.map(sanitizeInput);
  }

  if (input !== null && typeof input === 'object') {
    const sanitized: any = {};
    for (const key in input) {
      // Skip keys that start with $ (MongoDB operators)
      if (key.startsWith('$')) {
        continue;
      }
      sanitized[key] = sanitizeInput(input[key]);
    }
    return sanitized;
  }

  return input;
};

/**
 * Check if input contains NoSQL injection patterns
 */
export const containsNoSQLInjection = (input: any): boolean => {
  if (typeof input === 'string') {
    return input.includes('$');
  }

  if (Array.isArray(input)) {
    return input.some(containsNoSQLInjection);
  }

  if (input !== null && typeof input === 'object') {
    for (const key in input) {
      if (key.startsWith('$') || containsNoSQLInjection(input[key])) {
        return true;
      }
    }
  }

  return false;
};
