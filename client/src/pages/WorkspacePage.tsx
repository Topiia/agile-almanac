import { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppSelector, useAppDispatch } from '../hooks/useRedux';
import { setTasks, setLoading, updateTask } from '../store/slices/tasksSlice';
import taskService from '../services/taskService';
import workspaceService from '../services/workspaceService';
import socketService from '../services/socketService';
import TaskCard from '../components/TaskCard';
import TaskForm from '../components/TaskForm';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../components/ToastContainer';
import { Task, Workspace } from '../types';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Search, LayoutGrid, List as ListIcon, Plus, Filter, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';

const WorkspacePage = () => {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { items: tasks, loading } = useAppSelector((state) => state.tasks);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'in-progress' | 'done'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  // WebSocket connection management
  useEffect(() => {
    socketService.connect();
    const handleConnectionChange = (connected: boolean) => setIsSocketConnected(connected);
    socketService.onConnectionChange(handleConnectionChange);
    return () => {
      socketService.offConnectionChange(handleConnectionChange);
      if (workspaceId) socketService.leaveWorkspace(workspaceId);
      socketService.disconnect();
    };
  }, []);

  useEffect(() => {
    if (workspaceId && socketService.isConnected()) {
      socketService.joinWorkspace(workspaceId);
    }
  }, [workspaceId, isSocketConnected]);

  useEffect(() => {
    const handleTaskUpdate = (data: { task: Task }) => {
      dispatch(updateTask(data.task));
    };
    socketService.onTaskUpdate(handleTaskUpdate);
    return () => socketService.offTaskUpdate(handleTaskUpdate);
  }, [dispatch]);

  useEffect(() => {
    if (workspaceId) {
      loadWorkspace();
      loadTasks();
    }
  }, [workspaceId]);

  const loadWorkspace = async () => {
    try {
      if (!workspaceId) return;
      const response = await workspaceService.getWorkspaceById(workspaceId);
      setWorkspace(response.data);
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to load workspace');
    }
  };

  const loadTasks = async () => {
    try {
      if (!workspaceId) return;
      dispatch(setLoading(true));
      const tasks = await taskService.getTasks(workspaceId);
      dispatch(setTasks(tasks));
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to load tasks');
      dispatch(setLoading(false));
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await taskService.deleteTask(taskId);
      toast.success('Task deleted successfully');
      await loadTasks();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to delete task');
      loadTasks();
    }
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsFormOpen(true);
  };

  const handleFormClose = () => {
    setIsFormOpen(false);
    setEditingTask(null);
  };

  const handleFormSubmit = async (data: any) => {
    try {
      setIsSubmitting(true);
      if (editingTask) {
        await taskService.updateTask(editingTask._id, data);
        toast.success('Task updated successfully');
      } else {
        await taskService.createTask({ ...data, workspace: workspaceId! });
        toast.success('Task created successfully');
      }
      setIsFormOpen(false);
      setEditingTask(null);
      await loadTasks();
    } catch (err: any) {
      const errorData = err.response?.data?.error;
      if (errorData?.code === 'VALIDATION_ERROR' && errorData?.details?.length > 0) {
        const messages = errorData.details.map((d: any) => d.message).join(', ');
        toast.error(`Validation failed: ${messages}`);
      } else {
        toast.error(errorData?.message || 'Failed to save task');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredTasks = tasks.filter(task => {
    const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
    const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const todoTasks = filteredTasks.filter(task => task.status === 'todo');
  const inProgressTasks = filteredTasks.filter(task => task.status === 'in-progress');
  const doneTasks = filteredTasks.filter(task => task.status === 'done');

  return (
    <>
      <Helmet>
        <title>{workspace?.name || 'Workspace'} - Agile Almanac</title>
      </Helmet>

      <div className="min-h-screen bg-background">
        <div className="bg-background/95 backdrop-blur border-b border-border sticky top-16 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                  <h1 className="text-2xl font-bold font-display bg-gradient-premium bg-clip-text text-transparent">
                    {workspace?.name}
                  </h1>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`w-2 h-2 rounded-full ${isSocketConnected ? 'bg-green-500 shadow-glow-green' : 'bg-red-500'}`} />
                    <span className="text-xs text-muted-foreground">{isSocketConnected ? 'Live Updates' : 'Connecting...'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto">
                <div className="relative flex-1 md:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search tasks..."
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <Button onClick={() => { setEditingTask(null); setIsFormOpen(true); }} className="whitespace-nowrap btn-primary">
                  <Plus className="h-4 w-4 mr-2" /> New Task
                </Button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
              <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 hide-scrollbar p-1 bg-black/5 rounded-full border border-white/5 backdrop-blur-sm">
                {(['all', 'todo', 'in-progress', 'done'] as const).map((status) => {
                  const isActive = statusFilter === status;
                  return (
                    <button
                      key={status}
                      onClick={() => setStatusFilter(status)}
                      className={cn(
                        "relative px-4 py-1.5 text-sm font-medium rounded-full transition-colors z-10 capitalize whitespace-nowrap",
                        isActive ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeFilter"
                          className="absolute inset-0 bg-primary rounded-full -z-10 shadow-sm"
                          transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        />
                      )}
                      <span className="flex items-center gap-2">
                        {status.replace('-', ' ')}
                        <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full transition-colors", isActive ? "bg-white/20" : "bg-black/5")}>
                          {status === 'all' ? tasks.length : tasks.filter(t => t.status === status).length}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="flex bg-secondary/50 p-1 rounded-lg border border-border">
                <Button
                  variant={viewMode === 'grid' ? 'default' : 'ghost'}
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setViewMode('grid')}
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === 'list' ? 'default' : 'ghost'}
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setViewMode('list')}
                >
                  <ListIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <LoadingSpinner size="lg" text="Loading tasks..." />
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
              <div className="bg-secondary/50 p-6 rounded-full mb-4">
                <Filter className="h-12 w-12 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-semibold mb-2">No tasks found</h3>
              <p className="text-muted-foreground max-w-sm mb-6">
                {searchQuery ? `No tasks matching "${searchQuery}"` : "Get started by creating your first task in this workspace."}
              </p>
              <Button onClick={() => { setEditingTask(null); setIsFormOpen(true); }} className="btn-primary">
                <Plus className="h-4 w-4 mr-2" /> Create Task
              </Button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {viewMode === 'grid' ? (
                <motion.div
                  key="grid"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="grid grid-cols-1 md:grid-cols-3 gap-6"
                >
                  {['todo', 'in-progress', 'done'].map((columnStatus) => {
                    const columnTasks = columnStatus === 'todo' ? todoTasks : columnStatus === 'in-progress' ? inProgressTasks : doneTasks;
                    if (statusFilter !== 'all' && statusFilter !== columnStatus) return null;

                    return (
                      <div key={columnStatus} className="space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-border">
                          <h3 className="font-semibold capitalize">{columnStatus.replace('-', ' ')}</h3>
                          <Badge variant="outline">{columnTasks.length}</Badge>
                        </div>
                        <div className="space-y-3">
                          {columnTasks.map((task) => (
                            <motion.div key={task._id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                              <TaskCard
                                task={task}
                                onEdit={handleEditTask}
                                onDelete={handleDeleteTask}
                              />
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </motion.div>
              ) : (
                <motion.div
                  key="list"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {filteredTasks.map((task) => (
                    <motion.div key={task._id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
                      <TaskCard
                        task={task}
                        onEdit={handleEditTask}
                        onDelete={handleDeleteTask}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </main>
      </div>

      <TaskForm
        isOpen={isFormOpen}
        onClose={handleFormClose}
        onSubmit={handleFormSubmit}
        task={editingTask}
        isLoading={isSubmitting}
      />
    </>
  );
};

export default WorkspacePage;
