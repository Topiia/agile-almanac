import { useState, useEffect } from 'react';
import { Task } from '../types';
import taskService from '../services/taskService';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { X, Upload, FileText, Check, AlertCircle } from 'lucide-react';

interface TaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  task: Task | null;
  isLoading: boolean;
}

const TaskForm = ({ isOpen, onClose, onSubmit, task, isLoading }: TaskFormProps) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'todo' | 'in-progress' | 'done'>('todo');
  const [dueDate, setDueDate] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setStatus(task.status);
      setDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
      setAssignedTo(task.assignedTo || '');
    } else {
      setTitle('');
      setDescription('');
      setStatus('todo');
      setDueDate('');
      setAssignedTo('');
    }
    setFile(null);
    setUploadError(null);
  }, [task, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const data: any = {
      title,
      description,
      status,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      assignedTo: assignedTo && assignedTo.trim() !== '' ? assignedTo : null,
    };

    await onSubmit(data);

    if (file && task) {
      try {
        setIsUploading(true);
        setUploadError(null);
        await taskService.uploadAttachment(task._id, file);
        setFile(null);
      } catch (err: any) {
        setUploadError(err.response?.data?.error?.message || 'Failed to upload file');
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setUploadError(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-background/80 backdrop-blur-md animate-fade-in p-0">
      <div className="relative w-full sm:max-w-lg bg-card/95 supports-[backdrop-filter]:bg-card/85 backdrop-blur-xl sm:rounded-2xl rounded-t-2xl shadow-premium border border-border/50 overflow-hidden animate-slide-up sm:animate-scale-in flex flex-col max-h-[90vh] sm:max-h-[85vh]">

        {/* Fixed Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-border/50 shrink-0 bg-card/50">
          <h3 className="text-xl font-bold font-display tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
            {task ? 'Edit Task' : 'New Task'}
          </h3>
          <Button variant="ghost" size="icon" onClick={onClose} disabled={isLoading || isUploading} className="rounded-full hover:bg-destructive/10 hover:text-destructive">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 space-y-5 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
          <form id="task-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Input
                label="Task Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                disabled={isLoading || isUploading}
                className="peer font-medium"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="flex w-full rounded-xl border border-input/30 bg-background/50 px-4 py-3 text-sm ring-offset-background placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-300 resize-none hover:bg-background/80"
                disabled={isLoading || isUploading}
                placeholder="What needs to be done?"
              />
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Status</label>
                <div className="relative">
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'todo' | 'in-progress' | 'done')}
                    className="flex h-12 w-full appearance-none rounded-xl border border-input/30 bg-background/50 px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 transition-all hover:bg-background/80"
                    disabled={isLoading || isUploading}
                  >
                    <option value="todo">To Do</option>
                    <option value="in-progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-muted-foreground">
                    <svg className="h-4 w-4 fill-current" viewBox="0 0 20 20"><path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" fillRule="evenodd"></path></svg>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Input
                  label="Due Date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  disabled={isLoading || isUploading}
                  className="peer"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Input
                label="Assignee (User ID)"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                disabled={isLoading || isUploading}
                className="peer"
              />
            </div>

            {task && (
              <div className="space-y-4 pt-4 border-t border-border/50">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Upload className="h-3 w-3" /> Attachments
                </span>

                <div className="flex items-center gap-4">
                  <label className="flex-1 cursor-pointer">
                    <div className="flex items-center justify-center w-full h-24 border-2 border-dashed border-border/50 rounded-xl hover:border-primary/50 hover:bg-primary/5 transition-all group">
                      <div className="flex flex-col items-center pt-2 pb-3">
                        <Upload className="w-6 h-6 text-muted-foreground group-hover:text-primary mb-2 transition-colors" />
                        <p className="text-xs text-muted-foreground">Click to upload</p>
                      </div>
                      <input type="file" className="hidden" onChange={handleFileChange} disabled={isLoading || isUploading} accept="image/*,.pdf,.doc,.docx,.txt" />
                    </div>
                  </label>
                </div>

                {file && (
                  <div className="flex items-center gap-3 p-3 bg-primary/10 rounded-xl border border-primary/20 animate-fade-in">
                    <div className="p-2 bg-primary/20 rounded-lg">
                      <FileText className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{file.name}</p>
                      <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setFile(null)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {uploadError && (
                  <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-xl">
                    <AlertCircle className="h-4 w-4" />
                    {uploadError}
                  </div>
                )}

                {task.attachments && task.attachments.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Existing files:</p>
                    <div className="grid gap-2">
                      {task.attachments.map((attachment, index) => (
                        <div key={index} className="flex items-center gap-2 text-sm p-2 bg-secondary/30 rounded-lg border border-border/30">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="truncate flex-1 text-foreground/80">{attachment.split('/').pop()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Spacer for button area safety */}
            <div className="h-4"></div>
          </form>
        </div>

        {/* Fixed Footer */}
        <div className="p-4 border-t border-border/50 bg-card/50 shrink-0 flex gap-3 backdrop-blur-md">
          <Button
            type="button"
            variant="ghost"
            className="flex-1 rounded-xl h-11"
            onClick={onClose}
            disabled={isLoading || isUploading}
          >
            Cancel
          </Button>
          <Button
            type="submit" // Trigger form submit via form attribute or separate handler? Button outside form needs form="task-form"
            form="task-form"
            className="flex-1 rounded-xl h-11 shadow-lg shadow-primary/20 hover:shadow-primary/40 bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-all text-white font-semibold tracking-wide"
            disabled={isLoading || isUploading}
          >
            {isLoading || isUploading ? 'Saving...' : <><Check className="h-4 w-4 mr-2" /> Save Changes</>}
          </Button>
        </div>

      </div>
    </div>
  );
};

export default TaskForm;
