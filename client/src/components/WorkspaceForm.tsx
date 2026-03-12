import { useState, useEffect } from 'react';
import { Workspace } from '../types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { X, Check } from 'lucide-react';

interface WorkspaceFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; description: string }) => void;
  workspace?: Workspace | null;
  isLoading?: boolean;
}

const WorkspaceForm = ({ isOpen, onClose, onSubmit, workspace, isLoading }: WorkspaceFormProps) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<{ name?: string; description?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (workspace) {
      setName(workspace.name);
      setDescription(workspace.description);
    } else {
      setName('');
      setDescription('');
    }
    setErrors({});
    setIsSubmitting(false);
  }, [workspace, isOpen]);

  const validate = () => {
    const newErrors: { name?: string; description?: string } = {};

    if (!name.trim()) {
      newErrors.name = 'Workspace name is required';
    } else if (name.length < 3) {
      newErrors.name = 'Workspace name must be at least 3 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isSubmitting || isLoading) {
      return;
    }

    if (validate()) {
      setIsSubmitting(true);
      onSubmit({ name: name.trim(), description: description.trim() });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-background/80 backdrop-blur-md animate-fade-in p-0">
      <div className="relative w-full sm:max-w-md bg-card/95 supports-[backdrop-filter]:bg-card/85 backdrop-blur-xl sm:rounded-2xl rounded-t-2xl shadow-premium border border-border/50 overflow-hidden animate-slide-up sm:animate-scale-in flex flex-col max-h-[90vh]">

        {/* Fixed Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-border/50 shrink-0 bg-card/50">
          <h2 className="text-xl font-bold font-display tracking-tight bg-gradient-premium bg-clip-text text-transparent">
            {workspace ? 'Edit Workspace' : 'Create New Workspace'}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} disabled={isLoading || isSubmitting} className="rounded-full hover:bg-destructive/10 hover:text-destructive">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <form id="workspace-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Input
                label="Workspace Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Product Design Team"
                disabled={isLoading || isSubmitting}
                className={`font-medium ${errors.name ? 'border-destructive/50 ring-destructive/20' : ''}`}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-destructive font-medium ml-1">{errors.name}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">
                Description
              </label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="What is this workspace for?"
                disabled={isLoading || isSubmitting}
                className="resize-none"
              />
            </div>
          </form>
        </div>

        {/* Fixed Footer */}
        <div className="p-4 border-t border-border/50 bg-card/50 shrink-0 flex gap-3 backdrop-blur-md">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="flex-1 rounded-xl h-11"
            disabled={isLoading || isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="workspace-form"
            className="flex-1 rounded-xl h-11 shadow-lg shadow-primary/20 bg-gradient-premium"
            disabled={isLoading || isSubmitting}
          >
            {(isLoading || isSubmitting) ? 'Saving...' : <><Check className="h-4 w-4 mr-2" /> {workspace ? 'Update' : 'Create'}</>}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default WorkspaceForm;
