import api from './api';

interface Task {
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

interface CreateTaskData {
  workspace: string;
  title: string;
  description?: string;
  assignedTo?: string;
  status?: 'todo' | 'in-progress' | 'done';
  dueDate?: string;
}

interface UpdateTaskData {
  title?: string;
  description?: string;
  assignedTo?: string | null;
  status?: 'todo' | 'in-progress' | 'done';
  dueDate?: string | null;
}

interface TaskResponse {
  success: boolean;
  data: {
    task: Task;
  };
}

interface TasksResponse {
  success: boolean;
  data: {
    tasks: Task[];
  };
}

interface DeleteTaskResponse {
  success: boolean;
  data: {
    message: string;
  };
}

const taskService = {
  createTask: async (data: CreateTaskData): Promise<Task> => {
    const response = await api.post<TaskResponse>(`/workspaces/${data.workspace}/tasks`, data);
    return response.data.data.task;
  },

  getTasks: async (workspaceId: string): Promise<Task[]> => {
    const response = await api.get<TasksResponse>(`/workspaces/${workspaceId}/tasks`);
    return response.data.data.tasks;
  },

  getTaskById: async (id: string): Promise<Task> => {
    const response = await api.get<TaskResponse>(`/tasks/${id}`);
    return response.data.data.task;
  },

  updateTask: async (id: string, data: UpdateTaskData): Promise<Task> => {
    const response = await api.put<TaskResponse>(`/tasks/${id}`, data);
    return response.data.data.task;
  },

  deleteTask: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete<DeleteTaskResponse>(`/tasks/${id}`);
    return {
      success: response.data.success,
      message: response.data.data.message
    };
  },

  uploadAttachment: async (taskId: string, file: File): Promise<Task> => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post<TaskResponse>(
      `/tasks/${taskId}/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data.data.task;
  },
};

export default taskService;
