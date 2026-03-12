import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Task } from '../../types';

interface TasksState {
  items: Task[];
  loading: boolean;
}

const initialState: TasksState = {
  items: [],
  loading: false,
};

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    setTasks: (state, action: PayloadAction<Task[]>) => {
      state.items = action.payload;
      state.loading = false;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    updateTask: (state, action: PayloadAction<Task>) => {
      const index = state.items.findIndex(task => task._id === action.payload._id);
      if (index !== -1) {
        state.items[index] = action.payload;
      } else {
        // Task doesn't exist, add it (in case it was just created)
        state.items.push(action.payload);
      }
    },
  },
});

export const { setTasks, setLoading, updateTask } = tasksSlice.actions;
export default tasksSlice.reducer;
