import api from './api';
import { User } from '../types';

interface RegisterData {
  email: string;
  password: string;
  name: string;
}

interface LoginData {
  email: string;
  password: string;
}

interface AuthResponse {
  success: boolean;
  data: {
    user: {
      _id: string;
      email: string;
      name: string;
      role: string;
    };
    token: string;
  };
}

interface PasswordResetRequestData {
  email: string;
}

interface PasswordResetData {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

interface ProfileResponse {
  success: boolean;
  data: {
    user: User;
  };
}

const authService = {
  register: async (data: RegisterData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/register', data);
    return response.data;
  },

  login: async (data: LoginData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', data);
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },

  requestPasswordReset: async (data: PasswordResetRequestData): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/request-password-reset', data);
    return response.data;
  },

  resetPassword: async (data: PasswordResetData): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/reset-password', data);
    return response.data;
  },

  getProfile: async (): Promise<ProfileResponse> => {
    const response = await api.get<ProfileResponse>('/users/profile');
    return response.data;
  },
};

export default authService;
