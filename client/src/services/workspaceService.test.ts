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

describe('Workspace Service Unit Tests', () => {
  describe('validateWorkspacesResponse edge cases', () => {
    // Requirements 1.2, 1.4: Test with null response
    it('should return empty array for null response', () => {
      const result = validateWorkspacesResponse(null);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
      expect(result.length).toBe(0);
    });

    // Requirements 1.2, 1.4: Test with undefined response
    it('should return empty array for undefined response', () => {
      const result = validateWorkspacesResponse(undefined);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
      expect(result.length).toBe(0);
    });

    // Requirements 1.2, 1.4: Test with wrapped response structure
    it('should extract workspaces from wrapped response structure', () => {
      const mockWorkspaces = [
        {
          _id: '123',
          name: 'Test Workspace',
          description: 'Test Description',
          owner: 'user123',
          members: ['user123'],
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        }
      ];

      const wrappedResponse = {
        data: {
          workspaces: mockWorkspaces
        }
      };

      const result = validateWorkspacesResponse(wrappedResponse);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual(mockWorkspaces);
      expect(result.length).toBe(1);
      expect(result[0]._id).toBe('123');
      expect(result[0].name).toBe('Test Workspace');
    });

    // Requirements 1.2, 1.4: Test with non-array response
    it('should return empty array for non-array data (string)', () => {
      const response = {
        data: 'not an array'
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
      expect(result.length).toBe(0);
    });

    it('should return empty array for non-array data (number)', () => {
      const response = {
        data: 42
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
      expect(result.length).toBe(0);
    });

    it('should return empty array for non-array data (boolean)', () => {
      const response = {
        data: true
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
      expect(result.length).toBe(0);
    });

    it('should return empty array for non-array data (object without workspaces)', () => {
      const response = {
        data: {
          someOtherField: 'value',
          notWorkspaces: []
        }
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
      expect(result.length).toBe(0);
    });

    // Additional edge cases for robustness
    it('should return empty array for response without data property', () => {
      const response = {
        success: true,
        message: 'OK'
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
    });

    it('should return empty array for empty object response', () => {
      const result = validateWorkspacesResponse({});
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
    });

    it('should return valid workspaces for direct array response', () => {
      const mockWorkspaces = [
        {
          _id: '123',
          name: 'Workspace 1',
          description: 'Description 1',
          owner: 'user123',
          members: ['user123'],
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        {
          _id: '456',
          name: 'Workspace 2',
          description: 'Description 2',
          owner: 'user456',
          members: ['user456', 'user789'],
          createdAt: '2024-01-02T00:00:00.000Z',
          updatedAt: '2024-01-02T00:00:00.000Z',
        }
      ];

      const response = {
        data: mockWorkspaces
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual(mockWorkspaces);
      expect(result.length).toBe(2);
    });

    it('should return empty array for array with invalid workspace objects (missing _id)', () => {
      const invalidWorkspaces = [
        {
          name: 'Workspace 1',
          description: 'Description 1',
        }
      ];

      const response = {
        data: invalidWorkspaces
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
    });

    it('should return empty array for array with invalid workspace objects (missing name)', () => {
      const invalidWorkspaces = [
        {
          _id: '123',
          description: 'Description 1',
        }
      ];

      const response = {
        data: invalidWorkspaces
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
    });

    it('should return empty array for array with mixed valid and invalid items', () => {
      const mixedWorkspaces = [
        {
          _id: '123',
          name: 'Valid Workspace',
          description: 'Description',
          owner: 'user123',
          members: [],
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        {
          name: 'Invalid - missing _id',
        },
        'not an object'
      ];

      const response = {
        data: mixedWorkspaces
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
    });

    it('should return empty array for empty array response', () => {
      const response = {
        data: []
      };

      const result = validateWorkspacesResponse(response);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
      expect(result.length).toBe(0);
    });
  });
});
