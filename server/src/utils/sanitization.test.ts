import * as fc from 'fast-check';
import { sanitizeInput, containsNoSQLInjection } from './sanitization';

describe('Input Sanitization Property Tests', () => {
  /**
   * Feature: agile-almanac-task-manager, Property 3: Input sanitization prevents NoSQL injection
   * Validates: Requirements 1.5, 2.5, 4.4, 5.5, 6.4, 7.5, 8.5, 9.5
   * 
   * For any API endpoint that accepts user input, submitting data containing NoSQL injection 
   * patterns (e.g., `$where`, `$ne`, `$gt`) should result in the malicious operators being 
   * sanitized or the request being rejected.
   */
  test('Property 3: sanitized input should not contain NoSQL injection patterns', () => {
    // Generator for NoSQL injection operators
    const noSQLOperators = [
      '$where',
      '$ne',
      '$gt',
      '$gte',
      '$lt',
      '$lte',
      '$in',
      '$nin',
      '$regex',
      '$exists',
      '$or',
      '$and',
      '$not',
      '$nor',
      '$expr',
    ];

    // Generator for strings with NoSQL operators
    const stringWithOperator = fc.constantFrom(...noSQLOperators);

    // Generator for nested objects with operators
    const nestedObjectWithOperator = fc.oneof(
      fc.string().map(s => ({ field: `${s}$where` })),
      fc.record({
        email: fc.string().map(s => `${s}$ne`),
        password: fc.string(),
      }),
      fc.constant({
        $where: 'malicious',
        normalField: 'safe',
      }),
      fc.constant({
        nested: {
          $gt: 100,
        },
      }),
      fc.constant({
        $ne: 'value',
      })
    );

    // Property: After sanitization, no NoSQL injection patterns should remain
    fc.assert(
      fc.property(
        fc.oneof(
          stringWithOperator,
          nestedObjectWithOperator,
          fc.anything()
        ),
        (input) => {
          const sanitized = sanitizeInput(input);
          const hasInjection = containsNoSQLInjection(sanitized);
          
          // After sanitization, there should be no NoSQL injection patterns
          expect(hasInjection).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 3: sanitization should remove $ characters from strings', () => {
    fc.assert(
      fc.property(
        fc.string(),
        fc.constantFrom('$where', '$ne', '$gt', '$lt', '$in'),
        (baseString, operator) => {
          const input = `${baseString}${operator}${baseString}`;
          const sanitized = sanitizeInput(input);
          
          // Sanitized string should not contain $ characters
          expect(typeof sanitized).toBe('string');
          expect(sanitized).not.toContain('$');
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 3: sanitization should remove keys starting with $ from objects', () => {
    fc.assert(
      fc.property(
        fc.dictionary(
          fc.oneof(
            fc.string().filter(s => s.startsWith('$')),
            fc.string().filter(s => !s.startsWith('$'))
          ),
          fc.anything()
        ),
        (input) => {
          const sanitized = sanitizeInput(input);
          
          if (typeof sanitized === 'object' && sanitized !== null && !Array.isArray(sanitized)) {
            // No keys should start with $
            const keys = Object.keys(sanitized);
            const hasOperatorKey = keys.some(key => key.startsWith('$'));
            expect(hasOperatorKey).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 3: sanitization should preserve valid data', () => {
    fc.assert(
      fc.property(
        fc.record({
          email: fc.emailAddress().filter(e => !e.includes('$')),
          name: fc.string().filter(s => !s.includes('$')),
          age: fc.nat(),
        }),
        (input) => {
          const sanitized = sanitizeInput(input);
          
          // Valid data without injection patterns should be preserved
          expect(sanitized).toEqual(input);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 3: sanitization should handle nested objects recursively', () => {
    fc.assert(
      fc.property(
        fc.record({
          user: fc.record({
            profile: fc.record({
              data: fc.string(),
            }),
          }),
        }),
        (input) => {
          // Add injection pattern deep in the structure
          const malicious = {
            ...input,
            user: {
              ...input.user,
              profile: {
                ...input.user.profile,
                $where: 'malicious code',
              },
            },
          };

          const sanitized = sanitizeInput(malicious);
          
          // The $where key should be removed
          expect(containsNoSQLInjection(sanitized)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
