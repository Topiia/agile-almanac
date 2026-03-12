import { Workspace } from '../types';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from './ui/card';
import { Button } from './ui/button';
import { Edit2, Trash2, Users, ArrowRight } from 'lucide-react';

interface WorkspaceCardProps {
  workspace: Workspace;
  onEdit: (workspace: Workspace) => void;
  onDelete: (workspaceId: string) => void;
  onSelect: (workspace: Workspace) => void;
}

const WorkspaceCard = ({ workspace, onEdit, onDelete, onSelect }: WorkspaceCardProps) => {
  return (
    <Card
      className="group glass-panel hover:-translate-y-1 hover:shadow-glow transition-all duration-300 border-white/10 overflow-hidden relative cursor-pointer"
      onClick={() => onSelect(workspace)}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

      <CardHeader className="p-6 pb-2 relative z-10">
        <div className="flex justify-between items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-gradient-premium flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-500">
            <span className="text-white font-bold text-xl">{workspace.name.charAt(0).toUpperCase()}</span>
          </div>
          <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 -mr-2">
            <Button variant="ghost" size="icon" className="rounded-full text-primary hover:bg-primary/10">
              <ArrowRight className="h-5 w-5" />
            </Button>
          </div>
        </div>
        <CardTitle className="text-xl font-bold mt-4 group-hover:text-primary transition-colors">
          {workspace.name}
        </CardTitle>
      </CardHeader>

      <CardContent className="p-6 pt-2 relative z-10">
        <p className="text-sm text-muted-foreground line-clamp-2 h-10">
          {workspace.description || 'No description provided.'}
        </p>

        <div className="flex items-center gap-2 mt-4 text-xs font-medium text-muted-foreground bg-secondary/50 p-2 rounded-lg w-fit">
          <Users className="h-3.5 w-3.5" />
          {workspace.members.length + 1} Member{workspace.members.length !== 0 ? 's' : ''}
        </div>
      </CardContent>

      <CardFooter className="p-4 bg-black/5 border-t border-white/5 flex justify-end gap-2 relative z-10">
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => { e.stopPropagation(); onEdit(workspace); }}
          className="text-xs hover:bg-secondary"
        >
          <Edit2 className="h-3.5 w-3.5 mr-1.5" /> Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => { e.stopPropagation(); onDelete(workspace._id); }}
          className="text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
        </Button>
      </CardFooter>
    </Card>
  );
};

export default WorkspaceCard;
