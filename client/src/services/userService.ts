import api from './api';
import { User } from '../types';

interface ProfileResponse {
  success: boolean;
  data: {
    user: User;
  };
}

interface UpdateProfileData {
  name?: string;
  email?: string;
}

const userService = {
  getProfile: async (): Promise<ProfileResponse> => {
    const response = await api.get<ProfileResponse>('/users/profile');
    return response.data;
  },

  updateProfile: async (data: UpdateProfileData): Promise<ProfileResponse> => {
    const response = await api.put<ProfileResponse>('/users/profile', data);
    return response.data;
  },
};

export default userService;
