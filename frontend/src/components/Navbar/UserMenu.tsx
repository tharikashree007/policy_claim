import { LogOut, Settings, User as UserIcon, ChevronDown } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Avatar } from '@/components/ui/Avatar';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/utils/cn';

const itemClass = cn(
  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none cursor-pointer',
  'text-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
  'focus:bg-accent focus:text-accent-foreground',
);

export function UserMenu() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className="flex items-center gap-2 rounded-xl px-2 py-1.5 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="User menu"
        >
          <Avatar name={user?.full_name} src={user?.avatar} size="sm" />
          <span className="hidden max-w-[120px] truncate text-sm font-medium md:block">
            {user?.full_name ?? 'Account'}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-[200px] rounded-2xl border border-border bg-popover p-1.5 shadow-xl shadow-black/10 backdrop-blur-xl animate-fade-in"
        >
          {/* User info */}
          <div className="px-3 py-2">
            <p className="text-sm font-semibold text-foreground">{user?.full_name}</p>
            <p className="text-xs text-muted-foreground">{user?.email}</p>
          </div>

          <Separator className="my-1" />

          <DropdownMenu.Item className={itemClass} onSelect={() => navigate('/settings/profile')}>
            <UserIcon className="h-4 w-4 text-muted-foreground" />
            {t.settings.profile}
          </DropdownMenu.Item>

          <DropdownMenu.Item className={itemClass} onSelect={() => navigate('/settings')}>
            <Settings className="h-4 w-4 text-muted-foreground" />
            {t.nav.settings}
          </DropdownMenu.Item>

          <Separator className="my-1" />

          <DropdownMenu.Item
            className={cn(itemClass, 'text-destructive hover:bg-destructive/10 focus:bg-destructive/10')}
            onSelect={() => { logout(); navigate('/auth/login'); }}
          >
            <LogOut className="h-4 w-4" />
            {t.nav.signOut}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
