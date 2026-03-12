import api from './api';

interface Workspace {
  _id: string;
  name: string;
  description: string;
  owner: string;
  members: string[];
  createdAt: string;
  updatedAt: string;
}

interface CreateWorkspaceData {
  name: string;
  description?: string;
}

interface UpdateWorkspaceData {
  name?: string;
  description?: string;
  members?: string[];
}

interface WorkspaceResponse {
  success: boolean;
  data: Workspace;
}

interface WorkspacesResponse {
  success: boolean;
  data: Workspace[];
}

/**
 * Validates and normalizes workspace response data to ensure it's always an array.
 * Handles various response structures including:
 * - Direct array: { data: [...] }
 * - Wrapped object: { data: { workspaces: [...] } }
 * - Null/undefined responses
 * - Non-array responses
 * - Responses with getters that throw errors
 * 
 * @param response - The API response to validate
 * @returns An array of workspaces, or empty array if invalid
 */
export function validateWorkspacesResponse(response: any): Workspace[] {
  try {
    // Handle null or undefined response
    if (!response) {
      console.warn('Workspace response is null or undefined, returning empty array');
      return [];
    }

    // Handle missing data property
    if (!response.data) {
      console.warn('Workspace response missing data property, returning empty array');
      return [];
    }

    // Type guard: Check if data is directly an array
    if (Array.isArray(response.data)) {
      // Validate each item has required workspace properties
      const isValidWorkspaceArray = response.data.every((item: any) => 
        item && 
        typeof item === 'object' &&
        typeof item._id === 'string' &&
        typeof item.name === 'string'
      );
      
      if (isValidWorkspaceArray) {
        return response.data as Workspace[];
      } else {
        console.warn('Workspace array contains invalid items, returning empty array');
        return [];
      }
    }

    // Type guard: Check if data is wrapped in a workspaces property
    if (typeof response.data === 'object' && Array.isArray(response.data.workspaces)) {
      const isValidWorkspaceArray = response.data.workspaces.every((item: any) => 
        item && 
        typeof item === 'object' &&
        typeof item._id === 'string' &&
        typeof item.name === 'string'
      );
      
      if (isValidWorkspaceArray) {
        return response.data.workspaces as Workspace[];
      } else {
        console.warn('Wrapped workspace array contains invalid items, returning empty array');
        return [];
      }
    }

    // If we reach here, the response structure is not recognized
    console.warn('Unrecognized workspace response structure, returning empty array', response);
    return [];
  } catch (error) {
    // Handle any errors that occur during validation (e.g., getters that throw)
    console.warn('Error validating workspace response, returning empty array', error);
    return [];
  }
}

const workspaceService = {
  createWorkspace: async (data: CreateWorkspaceData): Promise<WorkspaceResponse> => {
    const response = await api.post<WorkspaceResponse>('/workspaces', data);
    return response.data;
  },

  getWorkspaces: async (): Promise<WorkspacesResponse> => {
    const response = await api.get<WorkspacesResponse>('/workspaces');
    return response.data;
  },

  getWorkspaceById: async (id: string): Promise<WorkspaceResponse> => {
    const response = await api.get<WorkspaceResponse>(`/workspaces/${id}`);
    return response.data;
  },

  updateWorkspace: async (id: string, data: UpdateWorkspaceData): Promise<WorkspaceResponse> => {
    const response = await api.put<WorkspaceResponse>(`/workspaces/${id}`, data);
    return response.data;
  },

  deleteWorkspace: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete(`/workspaces/${id}`);
    return response.data;
  },
};

export default workspaceService;
