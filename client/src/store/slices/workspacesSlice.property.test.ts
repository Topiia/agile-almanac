import * as fc from 'fast-check';
import workspacesReducer, { 
  setWorkspaces, 
  setCurrentWorkspace, 
  setLoading, 
  setError, 
  clearError 
} from './workspacesSlice';
import { Workspace } from '../../types';

// Feature: bug-fixes-dashboard-pwa, Property 2: Workspaces items is always an array
// Validates: Requirements 1.3

describe('Workspaces Slice Property Tests', () => {
  describe('Property 2: Workspaces items is always an array', () => {
    // Arbitrary generator for Workspace objects
    const workspaceArbitrary = fc.record({
      _id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ maxLength: 500 }),
      owner: fc.uuid(),
      members: fc.array(fc.uuid(), { maxLength: 10 }),
      createdAt: fc.integer({ min: 1577836800000, max: 1767225600000 }).map(ts => new Date(ts).toISOString()),
      updatedAt: fc.integer({ min: 1577836800000, max: 1767225600000 }).map(ts => new Date(ts).toISOString()),
    }) as fc.Arbitrary<Workspace>;

    it('should maintain items as an array after initialization', () => {
      fc.assert(
        fc.property(
          fc.constant(null),
          () => {
            // Initialize state
            const state = workspacesReducer(undefined, { type: '@@INIT' });
            
            // Property: items should be an array
            expect(Array.isArray(state.items)).toBe(true);
            expect(state.items).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain items as an array after setWorkspaces with valid array', () => {
      fc.assert(
        fc.property(
          fc.array(workspaceArbitrary, { maxLength: 20 }),
          (workspaces: Workspace[]) => {
            // Start with initial state
            let state = workspacesReducer(undefined, { type: '@@INIT' });
            
            // Dispatch setWorkspaces with valid array
            state = workspacesReducer(state, setWorkspaces(workspaces));
            
            // Property: items should always be an array
            expect(Array.isArray(state.items)).toBe(true);
            expect(state.items).toEqual(workspaces);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain items as an array after setWorkspaces with invalid payload', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant(null),
            fc.constant(undefined),
            fc.string(),
            fc.integer(),
            fc.boolean(),
            fc.object()
          ),
          (invalidPayload: any) => {
            // Start with initial state
            let state = workspacesReducer(undefined, { type: '@@INIT' });
            
            // Dispatch setWorkspaces with invalid payload
            state = workspacesReducer(state, setWorkspaces(invalidPayload as any));
            
            // Property: items should still be an array (empty array as fallback)
            expect(Array.isArray(state.items)).toBe(true);
            expect(state.items).toEqual([]);
            expect(state.error).toBe('Invalid workspaces data received');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain items as an array through a sequence of random actions', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.oneof(
              // setWorkspaces with valid array
              fc.array(workspaceArbitrary, { maxLength: 10 }).map(workspaces => ({
                type: 'setWorkspaces',
                payload: workspaces
              })),
              // setWorkspaces with invalid payload
              fc.oneof(
                fc.constant(null),
                fc.string(),
                fc.integer(),
                fc.object()
              ).map(invalid => ({
                type: 'setWorkspaces',
                payload: invalid
              })),
              // setCurrentWorkspace
              fc.oneof(
                workspaceArbitrary,
                fc.constant(null)
              ).map(workspace => ({
                type: 'setCurrentWorkspace',
                payload: workspace
              })),
              // setLoading
              fc.boolean().map(loading => ({
                type: 'setLoading',
                payload: loading
              })),
              // setError
              fc.oneof(
                fc.string({ minLength: 1, maxLength: 100 }),
                fc.constant(null)
              ).map(error => ({
                type: 'setError',
                payload: error
              })),
              // clearError
              fc.constant({
                type: 'clearError',
                payload: undefined
              })
            ),
            { minLength: 1, maxLength: 20 }
          ),
          (actions: Array<{ type: string; payload: any }>) => {
            // Start with initial state
            let state = workspacesReducer(undefined, { type: '@@INIT' });
            
            // Verify initial state
            expect(Array.isArray(state.items)).toBe(true);
            
            // Apply sequence of actions
            for (const action of actions) {
              switch (action.type) {
                case 'setWorkspaces':
                  state = workspacesReducer(state, setWorkspaces(action.payload));
                  break;
                case 'setCurrentWorkspace':
                  state = workspacesReducer(state, setCurrentWorkspace(action.payload));
                  break;
                case 'setLoading':
                  state = workspacesReducer(state, setLoading(action.payload));
                  break;
                case 'setError':
                  state = workspacesReducer(state, setError(action.payload));
                  break;
                case 'clearError':
                  state = workspacesReducer(state, clearError());
                  break;
              }
              
              // Property: items should ALWAYS be an array after any action
              expect(Array.isArray(state.items)).toBe(true);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain items as an array when transitioning from populated to empty state', () => {
      fc.assert(
        fc.property(
          fc.array(workspaceArbitrary, { minLength: 1, maxLength: 10 }),
          (workspaces: Workspace[]) => {
            // Start with initial state
            let state = workspacesReducer(undefined, { type: '@@INIT' });
            
            // Populate with workspaces
            state = workspacesReducer(state, setWorkspaces(workspaces));
            expect(Array.isArray(state.items)).toBe(true);
            expect(state.items.length).toBeGreaterThan(0);
            
            // Clear workspaces
            state = workspacesReducer(state, setWorkspaces([]));
            
            // Property: items should still be an array (empty)
            expect(Array.isArray(state.items)).toBe(true);
            expect(state.items).toEqual([]);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
