import * as fc from 'fast-check';

// Mock the api module to avoid import.meta issues in Jest
jest.mock('./api', () => ({
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  }
}));

import { validateWorkspacesResponse } from './workspaceService';

// Feature: bug-fixes-dashboard-pwa, Property 1: Response validation always returns array type
// Validates: Requirements 1.2

describe('Workspace Service Property Tests', () => {
  describe('Property 1: Response validation always returns array type', () => {
    // Arbitrary generator for valid Workspace objects
    const validWorkspaceArbitrary = fc.record({
      _id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ maxLength: 500 }),
      owner: fc.uuid(),
      members: fc.array(fc.uuid(), { maxLength: 10 }),
      createdAt: fc.integer({ min: 1577836800000, max: 1767225600000 }).map(ts => new Date(ts).toISOString()),
      updatedAt: fc.integer({ min: 1577836800000, max: 1767225600000 }).map(ts => new Date(ts).toISOString()),
    });

    it('should always return an array for null or undefined responses', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant(null),
            fc.constant(undefined)
          ),
          (response: any) => {
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            expect(result).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for responses with missing data property', () => {
      fc.assert(
        fc.property(
          fc.record({
            success: fc.boolean(),
            message: fc.string(),
            // Intentionally no 'data' property
          }),
          (response: any) => {
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            expect(result).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for valid direct array responses', () => {
      fc.assert(
        fc.property(
          fc.array(validWorkspaceArbitrary, { maxLength: 20 }),
          (workspaces: any[]) => {
            const response = { data: workspaces };
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            expect(result).toEqual(workspaces);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for valid wrapped responses', () => {
      fc.assert(
        fc.property(
          fc.array(validWorkspaceArbitrary, { maxLength: 20 }),
          (workspaces: any[]) => {
            const response = { data: { workspaces } };
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            expect(result).toEqual(workspaces);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for non-array data property', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.string(),
            fc.integer(),
            fc.boolean(),
            fc.record({
              notWorkspaces: fc.string()
            })
          ),
          (invalidData: any) => {
            const response = { data: invalidData };
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            expect(result).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for arrays with invalid workspace objects', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.oneof(
              fc.record({ _id: fc.string() }), // Missing name
              fc.record({ name: fc.string() }), // Missing _id
              fc.string(),
              fc.integer(),
              fc.constant(null),
              fc.constant(undefined)
            ),
            { minLength: 1, maxLength: 10 }
          ),
          (invalidWorkspaces: any[]) => {
            const response = { data: invalidWorkspaces };
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            expect(result).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for any arbitrary response structure', () => {
      fc.assert(
        fc.property(
          fc.anything(),
          (response: any) => {
            const result = validateWorkspacesResponse(response);

            // Property: result must ALWAYS be an array, regardless of input
            expect(Array.isArray(result)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for mixed valid and invalid workspaces', () => {
      fc.assert(
        fc.property(
          fc.tuple(
            fc.array(validWorkspaceArbitrary, { minLength: 1, maxLength: 5 }),
            fc.array(
              fc.oneof(
                fc.record({ _id: fc.string() }), // Missing name
                fc.string(),
                fc.constant(null)
              ),
              { minLength: 1, maxLength: 5 }
            )
          ),
          ([validWorkspaces, invalidItems]: [any[], any[]]) => {
            // Mix valid and invalid items
            const mixedArray = [...validWorkspaces, ...invalidItems];
            const response = { data: mixedArray };
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            // Should return empty array because not all items are valid
            expect(result).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for deeply nested or complex structures', () => {
      fc.assert(
        fc.property(
          fc.record({
            data: fc.record({
              nested: fc.record({
                workspaces: fc.array(validWorkspaceArbitrary, { maxLength: 5 })
              })
            })
          }),
          (response: any) => {
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            // Should return empty array because structure doesn't match expected format
            expect(result).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return an array for empty arrays', () => {
      fc.assert(
        fc.property(
          fc.constant([] as any[]),
          (emptyArray: any[]) => {
            const response = { data: emptyArray };
            const result = validateWorkspacesResponse(response);

            // Property: result must always be an array
            expect(Array.isArray(result)).toBe(true);
            expect(result).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: bug-fixes-dashboard-pwa, Property 3: Malformed responses don't crash the application
  // Validates: Requirements 1.4
  describe('Property 3: Malformed responses don\'t crash the application', () => {
    it('should handle any malformed response without throwing exceptions', () => {
      fc.assert(
        fc.property(
          fc.anything(),
          (malformedResponse: any) => {
            // Property: No matter what input we provide, the function should not throw
            let didThrow = false;
            let result: any;

            try {
              result = validateWorkspacesResponse(malformedResponse);
            } catch (error) {
              didThrow = true;
            }

            // The function must never throw an exception
            expect(didThrow).toBe(false);
            // And it must always return an array
            expect(Array.isArray(result)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle circular references without crashing', () => {
      fc.assert(
        fc.property(
          fc.string(),
          fc.integer(),
          (str: string, num: number) => {
            // Create a circular reference
            const circular: any = { data: { value: str, num } };
            circular.data.self = circular;

            let didThrow = false;
            let result: any;

            try {
              result = validateWorkspacesResponse(circular);
            } catch (error) {
              didThrow = true;
            }

            // Should handle circular references gracefully
            expect(didThrow).toBe(false);
            expect(Array.isArray(result)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle responses with functions and symbols without crashing', () => {
      fc.assert(
        fc.property(
          fc.string(),
          (str: string) => {
            const malformed = {
              data: {
                func: () => { throw new Error('Should not be called'); },
                sym: Symbol('test'),
                value: str
              }
            };

            let didThrow = false;
            let result: any;

            try {
              result = validateWorkspacesResponse(malformed);
            } catch (error) {
              didThrow = true;
            }

            // Should handle non-serializable values gracefully
            expect(didThrow).toBe(false);
            expect(Array.isArray(result)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle extremely nested structures without stack overflow', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 10, max: 100 }),
          (depth: number) => {
            // Create deeply nested object
            let nested: any = { value: 'leaf' };
            for (let i = 0; i < depth; i++) {
              nested = { data: nested };
            }

            let didThrow = false;
            let result: any;

            try {
              result = validateWorkspacesResponse(nested);
            } catch (error) {
              didThrow = true;
            }

            // Should handle deep nesting without stack overflow
            expect(didThrow).toBe(false);
            expect(Array.isArray(result)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle arrays with malformed workspace-like objects', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              _id: fc.oneof(fc.string(), fc.integer(), fc.constant(null), fc.constant(undefined)),
              name: fc.oneof(fc.string(), fc.integer(), fc.constant(null), fc.constant(undefined)),
              extraField: fc.anything()
            }),
            { maxLength: 20 }
          ),
          (malformedWorkspaces: any[]) => {
            const response = { data: malformedWorkspaces };

            let didThrow = false;
            let result: any;

            try {
              result = validateWorkspacesResponse(response);
            } catch (error) {
              didThrow = true;
            }

            // Should handle malformed workspace objects without crashing
            expect(didThrow).toBe(false);
            expect(Array.isArray(result)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle responses with getters that throw errors', () => {
      fc.assert(
        fc.property(
          fc.string(),
          (errorMessage: string) => {
            const malformed = {
              get data() {
                throw new Error(errorMessage);
              }
            };

            let didThrow = false;
            let result: any;

            try {
              result = validateWorkspacesResponse(malformed);
            } catch (error) {
              didThrow = true;
            }

            // Should handle getter errors gracefully
            expect(didThrow).toBe(false);
            expect(Array.isArray(result)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle responses with proxy objects', () => {
      fc.assert(
        fc.property(
          fc.array(fc.string(), { maxLength: 10 }),
          (values: string[]) => {
            const target = { data: values };
            const proxy = new Proxy(target, {
              get(target, prop) {
                if (prop === 'data') {
                  return 'not an array';
                }
                return (target as any)[prop];
              }
            });

            let didThrow = false;
            let result: any;

            try {
              result = validateWorkspacesResponse(proxy);
            } catch (error) {
              didThrow = true;
            }

            // Should handle proxy objects gracefully
            expect(didThrow).toBe(false);
            expect(Array.isArray(result)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
