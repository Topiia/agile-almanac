import { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAppSelector, useAppDispatch } from '../hooks/useRedux';
import { setWorkspaces, setCurrentWorkspace, setLoading } from '../store/slices/workspacesSlice';
import { useNavigate } from 'react-router-dom';
import workspaceService, { validateWorkspacesResponse } from '../services/workspaceService';
import WorkspaceCard from '../components/WorkspaceCard';
import WorkspaceForm from '../components/WorkspaceForm';
import Layout from '../components/Layout';
import LoadingSpinner from '../components/LoadingSpinner';
import { Button } from '../components/ui/button';
import { useToast } from '../components/ToastContainer';
import { Workspace } from '../types';

const DashboardPage = () => {
  const { items: workspaces, loading } = useAppSelector((state) => state.workspaces);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();

  // Defensive: Ensure workspaces is always an array
  const safeWorkspaces = Array.isArray(workspaces) ? workspaces : [];

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState<Workspace | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // AbortController to cancel requests on unmount
    const abortController = new AbortController();
    let isMounted = true;

    const loadWorkspaces = async () => {
      try {
        dispatch(setLoading(true));
        const response = await workspaceService.getWorkspaces();

        // Only update state if component is still mounted
        if (isMounted) {
          // Validate response before dispatching to Redux
          const validatedData = validateWorkspacesResponse(response);
          dispatch(setWorkspaces(validatedData));
        }
      } catch (err: any) {
        // Ignore AbortError (happens when component unmounts)
        if (err.name !== 'AbortError' && isMounted) {
          const errorMessage = err.response?.data?.error?.message ||
            err.response?.data?.message ||
            'Failed to load workspaces. Please try again.';
          toast.error(errorMessage);
          dispatch(setLoading(false));
        }
      }
    };

    loadWorkspaces();

    // Cleanup function to prevent duplicate calls and state updates after unmount
    return () => {
      isMounted = false;
      abortController.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]); // toast is intentionally excluded to prevent infinite re-renders

  const loadWorkspaces = async () => {
    try {
      dispatch(setLoading(true));
      const response = await workspaceService.getWorkspaces();
      // Validate response before dispatching to Redux
      const validatedData = validateWorkspacesResponse(response);
      dispatch(setWorkspaces(validatedData));
    } catch (err: any) {
      const errorMessage = err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Failed to load workspaces. Please try again.';
      toast.error(errorMessage);
      dispatch(setLoading(false));
    }
  };

  const handleCreateWorkspace = () => {
    setEditingWorkspace(null);
    setIsFormOpen(true);
  };

  const handleEditWorkspace = (workspace: Workspace) => {
    setEditingWorkspace(workspace);
    setIsFormOpen(true);
  };

  const handleDeleteWorkspace = async (workspaceId: string) => {
    if (!window.confirm('Are you sure you want to delete this workspace? All tasks will be deleted.')) {
      return;
    }

    try {
      await workspaceService.deleteWorkspace(workspaceId);
      toast.success('Workspace deleted successfully');
      await loadWorkspaces();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to delete workspace');
    }
  };

  const handleSelectWorkspace = (workspace: Workspace) => {
    dispatch(setCurrentWorkspace(workspace));
    navigate(`/workspace/${workspace._id}`);
  };

  const handleFormSubmit = async (data: { name: string; description: string }) => {
    try {
      setIsSubmitting(true);

      if (editingWorkspace) {
        await workspaceService.updateWorkspace(editingWorkspace._id, data);
        toast.success('Workspace updated successfully');
      } else {
        await workspaceService.createWorkspace(data);
        toast.success('Workspace created successfully');
      }

      setIsFormOpen(false);
      setEditingWorkspace(null);
      await loadWorkspaces();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to save workspace');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormClose = () => {
    setIsFormOpen(false);
    setEditingWorkspace(null);
  };

  return (
    <>
      <Helmet>
        <title>Dashboard - Agile Almanac</title>
        <meta name="description" content="Manage your workspaces and collaborate with your team" />
        <meta name="keywords" content="task management, workspaces, collaboration, agile" />
      </Helmet>

      <Layout>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div>
            <h2 className="text-3xl font-bold font-display tracking-tight">Dashboard</h2>
            <p className="text-muted-foreground mt-1">Manage your workspaces and projects</p>
          </div>
          <Button
            onClick={handleCreateWorkspace}
            className="rounded-full shadow-lg shadow-primary/20 btn-primary"
            variant="premium"
          >
            <span className="mr-2">+</span> Create Workspace
          </Button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4 animate-fade-in">
            <LoadingSpinner size="lg" />
            <p className="text-muted-foreground animate-pulse">Loading your workspaces...</p>
          </div>
        ) : safeWorkspaces.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in glass-panel rounded-3xl border-dashed border-2 border-white/20 bg-white/5">
            <div className="h-20 w-20 rounded-full bg-secondary/50 flex items-center justify-center mb-6">
              <span className="text-4xl">🚀</span>
            </div>
            <h3 className="text-xl font-bold mb-2">No workspaces yet</h3>
            <p className="text-muted-foreground max-w-sm mb-8">
              Create your first workspace to start organizing your tasks and collaborating with your team.
            </p>
            <Button
              onClick={handleCreateWorkspace}
              variant="premium"
              size="lg"
              className="rounded-full shadow-glow"
            >
              Start New Workspace
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-slide-up">
            {safeWorkspaces.map((workspace) => (
              <WorkspaceCard
                key={workspace._id}
                workspace={workspace}
                onEdit={handleEditWorkspace}
                onDelete={handleDeleteWorkspace}
                onSelect={handleSelectWorkspace}
              />
            ))}
          </div>
        )}

        <WorkspaceForm
          isOpen={isFormOpen}
          onClose={handleFormClose}
          onSubmit={handleFormSubmit}
          workspace={editingWorkspace}
          isLoading={isSubmitting}
        />
      </Layout>
    </>
  );
};

export default DashboardPage;
