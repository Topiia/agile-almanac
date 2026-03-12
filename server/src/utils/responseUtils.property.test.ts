import * as fc from 'fast-check';
import { excludeSensitiveFields, containsSensitiveFields } from './responseUtils';

/**
 * Feature: agile-almanac-task-manager, Property 25: API responses never expose sensitive data
 * Validates: Requirements 12.5
 * 
 * For any API response from the system, the response should never contain 
 * password hashes, JWT secrets, or other sensitive configuration values.
 */
describe('Property 25: API responses never expose sensitive data', () => {
  // Generator for objects with sensitive fields
  const sensitiveFieldGen = fc.constantFrom(
    'password',
    'passwordHash',
    '__v',
    'JWT_SECRET',
    'DB_URI',
    'token',
    'resetToken'
  );

  const objectWithSensitiveFieldsGen = fc.record({
    id: fc.string(),
    name: fc.string(),
    email: fc.emailAddress(),
    sensitiveField: fc.tuple(sensitiveFieldGen, fc.string()).map(([key, value]) => ({ [key]: value })),
    nested: fc.option(
      fc.record({
        data: fc.string(),
        sensitiveProp: fc.tuple(sensitiveFieldGen, fc.string()).map(([key, value]) => ({ [key]: value })),
      }),
      { nil: undefined }
    ),
  }).map(obj => ({
    ...obj,
    ...obj.sensitiveField,
    nested: obj.nested ? { ...obj.nested, ...obj.nested.sensitiveProp } : undefined,
  }));

  it('should remove all sensitive fields from any object', () => {
    fc.assert(
      fc.property(objectWithSensitiveFieldsGen, (data) => {
        const sanitized = excludeSensitiveFields(data);
        
        // The sanitized data should not contain any sensitive fields
        const hasSensitiveFields = containsSensitiveFields(sanitized);
        
        expect(hasSensitiveFields).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('should remove sensitive fields from arrays of objects', () => {
    fc.assert(
      fc.property(fc.array(objectWithSensitiveFieldsGen, { minLength: 1, maxLength: 10 }), (dataArray) => {
        const sanitized = excludeSensitiveFields(dataArray);
        
        // None of the objects in the array should contain sensitive fields
        const hasSensitiveFields = containsSensitiveFields(sanitized);
        
        expect(hasSensitiveFields).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('should preserve non-sensitive fields', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string(),
          name: fc.string(),
          email: fc.emailAddress(),
          password: fc.string(), // This should be removed
        }),
        (data) => {
          const sanitized = excludeSensitiveFields(data);
          
          // Non-sensitive fields should be preserved
          expect(sanitized.id).toBe(data.id);
          expect(sanitized.name).toBe(data.name);
          expect(sanitized.email).toBe(data.email);
          
          // Sensitive field should be removed
          expect(sanitized.password).toBeUndefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle deeply nested objects with sensitive fields', () => {
    fc.assert(
      fc.property(
        fc.record({
          user: fc.record({
            id: fc.string(),
            profile: fc.record({
              name: fc.string(),
              password: fc.string(), // Deeply nested sensitive field
            }),
          }),
        }),
        (data) => {
          const sanitized = excludeSensitiveFields(data);
          
          // Check that deeply nested sensitive fields are removed
          expect(sanitized.user.profile.password).toBeUndefined();
          
          // Non-sensitive fields should still be present
          expect(sanitized.user.id).toBe(data.user.id);
          expect(sanitized.user.profile.name).toBe(data.user.profile.name);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle null and undefined values', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constant(null), fc.constant(undefined), fc.record({ password: fc.string() })),
        (data) => {
          const sanitized = excludeSensitiveFields(data);
          
          if (data === null || data === undefined) {
            expect(sanitized).toBe(data);
          } else {
            expect(sanitized.password).toBeUndefined();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
