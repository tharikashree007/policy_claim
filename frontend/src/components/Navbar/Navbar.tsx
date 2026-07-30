import { Menu, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSidebar } from '@/contexts/SidebarContext';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/Button';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';
import { NotificationBell } from './NotificationBell';
import { LanguageSwitcher } from './LanguageSwitcher';
import { cn } from '@/utils/cn';

interface NavbarProps {
  className?: string;
}

export function Navbar({ className }: NavbarProps) {
  const { toggle } = useSidebar();
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className={cn(
        'sticky top-0 z-40 flex h-16 items-center gap-4 px-4 md:px-6',
        // glassmorphism bar
        'border-b border-white/10 bg-background/80 backdrop-blur-xl',
        className,
      )}
    >
      {/* ── Left: hamburger + logo ─────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        {isAuthenticated && (
          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-label="Toggle sidebar"
            className="lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </Button>
        )}

        <Link
          to={isAuthenticated ? '/dashboard' : '/'}
          className="flex items-center gap-2 rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-md shadow-brand-500/30">
            <Shield className="h-4 w-4 text-white" />
          </span>
          <span className="hidden font-semibold tracking-tight text-foreground sm:block">
            Policy<span className="text-brand-500">Guard</span>{' '}
            <span className="text-muted-foreground font-normal">AI</span>
          </span>
        </Link>
      </div>

      {/* ── Spacer ────────────────────────────────────────────────────── */}
      <div className="flex-1" />

      {/* ── Right: actions ────────────────────────────────────────────── */}
      <div className="flex items-center gap-1">
        <LanguageSwitcher />
        <ThemeToggle />
        {isAuthenticated ? (
          <>
            <NotificationBell />
            <UserMenu />
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/auth/login">{t.nav.signIn}</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/auth/register">{t.nav.getStarted}</Link>
            </Button>
          </div>
        )}
      </div>
    </motion.header>
  );
}
