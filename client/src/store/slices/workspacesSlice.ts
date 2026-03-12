import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Workspace } from '../../types';

interface WorkspacesState {
  items: Workspace[];
  current: Workspace | null;
  loading: boolean;
  error: string | null;
}

const initialState: WorkspacesState = {
  items: [],
  current: null,
  loading: false,
  error: null,
};

const workspacesSlice = createSlice({
  name: 'workspaces',
  initialState,
  reducers: {
    setWorkspaces: (state, action: PayloadAction<Workspace[]>) => {
      // Validate payload is an array before updating state
      if (Array.isArray(action.payload)) {
        state.items = action.payload;
        state.loading = false;
        state.error = null;
      } else {
        // If payload is not an array, keep items as empty array and set error
        console.warn('Payload is not an array, setting items to empty array');
        state.items = [];
        state.loading = false;
        state.error = 'Invalid workspaces data received';
      }
    },
    setCurrentWorkspace: (state, action: PayloadAction<Workspace | null>) => {
      state.current = action.payload;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

export const { setWorkspaces, setCurrentWorkspace, setLoading, setError, clearError } = workspacesSlice.actions;
export default workspacesSlice.reducer;
