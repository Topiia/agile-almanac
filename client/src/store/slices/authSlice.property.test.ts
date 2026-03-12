import * as fc from 'fast-check';
import authReducer, { setCredentials, logout } from './authSlice';
import { User } from '../../types';

// Feature: agile-almanac-task-manager, Property 7: Client-side logout clears authentication state
// Validates: Requirements 3.1, 3.2

describe('Auth Slice Property Tests', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
    (localStorage.getItem as jest.Mock).mockClear();
    (localStorage.setItem as jest.Mock).mockClear();
    (localStorage.removeItem as jest.Mock).mockClear();
  });

  describe('Property 7: Client-side logout clears authentication state', () => {
    it('should clear all authentication state from Redux store and localStorage for any authenticated user', () => {
      fc.assert(
        fc.property(
          // Generate arbitrary user data
          fc.record({
            _id: fc.uuid(),
            email: fc.emailAddress(),
            name: fc.string({ minLength: 1, maxLength: 50 }),
            role: fc.constantFrom('user', 'admin'),
          }),
          // Generate arbitrary JWT token
          fc.string({ minLength: 20, maxLength: 200 }),
          (user: User, token: string) => {
            // Setup: Create an authenticated state
            let state = authReducer(undefined, { type: '@@INIT' });
            
            // Authenticate the user
            state = authReducer(state, setCredentials({ user, token }));
            
            // Verify user is authenticated
            expect(state.isAuthenticated).toBe(true);
            expect(state.user).toEqual(user);
            expect(state.token).toBe(token);
            
            // Verify localStorage was called to persist data
            expect(localStorage.setItem).toHaveBeenCalledWith('token', token);
            expect(localStorage.setItem).toHaveBeenCalledWith('user', JSON.stringify(user));
            
            // Action: Logout
            state = authReducer(state, logout());
            
            // Property: After logout, all authentication state should be cleared
            expect(state.isAuthenticated).toBe(false);
            expect(state.user).toBeNull();
            expect(state.token).toBeNull();
            
            // Property: localStorage should be cleared
            expect(localStorage.removeItem).toHaveBeenCalledWith('token');
            expect(localStorage.removeItem).toHaveBeenCalledWith('user');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle logout when already logged out (idempotent)', () => {
      fc.assert(
        fc.property(
          fc.constant(null),
          () => {
            // Setup: Start with logged out state
            let state = authReducer(undefined, { type: '@@INIT' });
            
            // Verify initial logged out state
            expect(state.isAuthenticated).toBe(false);
            expect(state.user).toBeNull();
            expect(state.token).toBeNull();
            
            // Action: Logout when already logged out
            state = authReducer(state, logout());
            
            // Property: State should remain cleared (idempotent)
            expect(state.isAuthenticated).toBe(false);
            expect(state.user).toBeNull();
            expect(state.token).toBeNull();
            
            // Property: localStorage removal should still be called
            expect(localStorage.removeItem).toHaveBeenCalledWith('token');
            expect(localStorage.removeItem).toHaveBeenCalledWith('user');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should clear authentication state regardless of the order of operations', () => {
      fc.assert(
        fc.property(
          fc.record({
            _id: fc.uuid(),
            email: fc.emailAddress(),
            name: fc.string({ minLength: 1, maxLength: 50 }),
            role: fc.constantFrom('user', 'admin'),
          }),
          fc.string({ minLength: 20, maxLength: 200 }),
          fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }),
          (user: User, token: string, operations: boolean[]) => {
            let state = authReducer(undefined, { type: '@@INIT' });
            
            // Perform a series of login/logout operations
            for (const shouldLogin of operations) {
              if (shouldLogin) {
                state = authReducer(state, setCredentials({ user, token }));
              } else {
                state = authReducer(state, logout());
              }
            }
            
            // Final logout
            state = authReducer(state, logout());
            
            // Property: Final state should always be cleared after logout
            expect(state.isAuthenticated).toBe(false);
            expect(state.user).toBeNull();
            expect(state.token).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
