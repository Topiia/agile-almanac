import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sanitizeInput } from '../utils/sanitization';

/**
 * Factory function to create validation middleware for Zod schemas
 * @param schema - Zod schema to validate against
 * @param source - Which part of the request to validate ('body', 'params', 'query')
 */
export const validateMiddleware = (
  schema: ZodSchema,
  source: 'body' | 'params' | 'query' = 'body'
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Sanitize input before validation
      const dataToValidate = sanitizeInput(req[source]);

      // Replace the request data with sanitized version
      req[source] = dataToValidate;

      // Validate against schema
      const validated = schema.parse(dataToValidate);

      // Replace with validated data
      req[source] = validated;

      next();
    } catch (error) {
      const fs = require('fs');
      fs.appendFileSync('debug_validation.log', `[VALIDATION ERROR] ${new Date().toISOString()}: ${error}\n`);
      console.error('[VALIDATION ERROR]', error);
      if (error instanceof ZodError) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Validation failed',
            code: 'VALIDATION_ERROR',
            details: error.errors.map((err) => ({
              path: err.path.join('.'),
              message: err.message,
            })),
          },
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid request data',
            code: 'BAD_REQUEST',
          },
        });
      }
    }
  };
};
