// User types
export interface User {
  _id: string;
  email: string;
  name: string;
  role: string;
  createdAt?: string;
  updatedAt?: string;
}

// Workspace types
export interface Workspace {
  _id: string;
  name: string;
  description: string;
  owner: string;
  members: string[];
  createdAt: string;
  updatedAt: string;
}

// Task types
export interface Task {
  _id: string;
  workspace: string;
  title: string;
  description: string;
  assignedTo: string | null;
  status: 'todo' | 'in-progress' | 'done';
  dueDate: string | null;
  attachments: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// API Error Details type (replaces any for better type safety)
export interface ApiErrorDetails {
  validationErrors?: Record<string, string[]>;
  stack?: string;
  context?: Record<string, unknown>;
  [key: string]: unknown; // Allow additional error-specific fields
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: {
    message: string;
    code: string;
    details?: ApiErrorDetails;
  };
}

export interface ApiError {
  success: false;
  error: {
    message: string;
    code: string;
    details?: ApiErrorDetails;
  };
}
