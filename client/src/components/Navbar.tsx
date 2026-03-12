import { useNavigate, useLocation } from 'react-router-dom';
import { useAppSelector, useAppDispatch } from '../hooks/useRedux';
import { logout } from '../store/slices/authSlice';
import { ThemeSwitcher } from './ThemeSwitcher';
import { Button } from './ui/button';
import { cn } from '../lib/utils';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';

const Navbar = () => {
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  if (!isAuthenticated) return null;

  const navLinks = [
    { name: 'Dashboard', path: '/dashboard' },
    { name: 'Profile', path: '/profile' },
  ];

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-8">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-2xl font-bold bg-gradient-premium text-transparent bg-clip-text font-display tracking-tight"
            >
              Agile Almanac
            </button>

            <div className="hidden md:flex items-center space-x-2">
              {navLinks.map((link) => (
                <Button
                  key={link.path}
                  variant={isActive(link.path) ? "secondary" : "ghost"}
                  onClick={() => navigate(link.path)}
                  className={cn(
                    "text-sm font-medium transition-colors",
                    isActive(link.path) && "bg-secondary text-secondary-foreground"
                  )}
                >
                  {link.name}
                </Button>
              ))}
            </div>
          </div>

          <div className="hidden md:flex items-center space-x-4">
            <span className="text-sm text-muted-foreground">
              Welcome, <span className="font-medium text-foreground">{user?.name}</span>
            </span>
            <ThemeSwitcher />
            <Button
              onClick={handleLogout}
              variant="destructive"
              size="sm"
            >
              Logout
            </Button>
          </div>

          <div className="flex md:hidden">
            <Button variant="ghost" size="icon" onClick={() => setIsMenuOpen(!isMenuOpen)}>
              {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </div>

      {isMenuOpen && (
        <div className="md:hidden border-t border-border/40 bg-background">
          <div className="space-y-1 px-4 pb-3 pt-2">
            {navLinks.map((link) => (
              <Button
                key={link.path}
                variant={isActive(link.path) ? "secondary" : "ghost"}
                className="w-full justify-start"
                onClick={() => {
                  navigate(link.path);
                  setIsMenuOpen(false);
                }}
              >
                {link.name}
              </Button>
            ))}
            <div className="flex items-center justify-between py-2 border-t border-border/40 mt-2">
              <span className="text-sm text-muted-foreground px-2">
                {user?.name}
              </span>
              <ThemeSwitcher />
            </div>
            <Button
              onClick={handleLogout}
              variant="destructive"
              className="w-full mt-2"
            >
              Logout
            </Button>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
