import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import workspacesReducer from './slices/workspacesSlice';
import tasksReducer from './slices/tasksSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    workspaces: workspacesReducer,
    tasks: tasksReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
