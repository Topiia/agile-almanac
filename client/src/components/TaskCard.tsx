import { Task } from '../types';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Calendar, Paperclip, User, Edit2, Trash2, Clock } from 'lucide-react';
import { cn } from '../lib/utils';


interface TaskCardProps {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete: (taskId: string) => void;
}

const TaskCard = ({ task, onEdit, onDelete }: TaskCardProps) => {
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'No due date';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" | "premium" => {
    switch (status) {
      case 'todo': return 'outline';
      case 'in-progress': return 'premium';
      case 'done': return 'default';
      default: return 'outline';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'todo': return 'To Do';
      case 'in-progress': return 'In Progress';
      case 'done': return 'Completed';
      default: return status;
    }
  }

  return (
    <Card className="group glass-panel hover:-translate-y-1 hover:shadow-glow transition-all duration-300 border-white/10 overflow-hidden relative">
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

      <CardHeader className="p-4 pb-3 relative z-10">
        <div className="flex justify-between items-start gap-3">
          <CardTitle
            className="text-base font-semibold leading-snug line-clamp-2 cursor-pointer group-hover:text-primary transition-colors text-foreground/90"
            onClick={() => onEdit(task)}
          >
            {task.title}
          </CardTitle>
          <Badge variant={getStatusVariant(task.status)} className="capitalize shrink-0 shadow-sm">
            {getStatusLabel(task.status)}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-0 relative z-10">
        {task.description && (
          <p className="text-sm text-muted-foreground/80 line-clamp-2 mb-4 font-normal">
            {task.description}
          </p>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground/70">
          <div className={cn("flex items-center gap-1.5 transition-colors", task.dueDate && "text-foreground/80")}>
            <Clock className="h-3.5 w-3.5" />
            <span>{formatDate(task.dueDate)}</span>
          </div>

          {task.assignedTo && (
            <div className="flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              <span>Assigned</span>
            </div>
          )}

          {task.attachments && task.attachments.length > 0 && (
            <div className="flex items-center gap-1.5 text-primary/80">
              <Paperclip className="h-3.5 w-3.5" />
              <span>{task.attachments.length}</span>
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="p-3 bg-black/5 border-t border-white/5 flex gap-2 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-y-2 group-hover:translate-y-0 relative z-10">
        <Button
          variant="secondary"
          size="sm"
          className="flex-1 h-8 text-xs bg-secondary/80 hover:bg-secondary shadow-sm"
          onClick={() => onEdit(task)}
        >
          <Edit2 className="h-3.5 w-3.5 mr-1.5" /> Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          onClick={() => onDelete(task._id)}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </CardFooter>
    </Card>
  );
};

export default TaskCard;
