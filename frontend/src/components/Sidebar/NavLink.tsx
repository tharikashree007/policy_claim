import { NavLink as RouterNavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { NavItem } from '@/types';
import { Tooltip } from '@/components/ui/Tooltip';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/utils/cn';
import { useLanguage } from '@/contexts/LanguageContext';

interface NavLinkProps {
  item: NavItem;
  collapsed?: boolean;
  onClick?: () => void;
}

export function NavLink({ item, collapsed, onClick }: NavLinkProps) {
  const { t } = useLanguage();
  const { label, href, icon: Icon, badge, navKey } = item;
  const displayLabel = navKey && t.nav[navKey] ? t.nav[navKey] : label;

  const inner = (
    <RouterNavLink
      to={href}
      onClick={onClick}
      end={href === '/dashboard'}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 outline-none',
          'focus-visible:ring-2 focus-visible:ring-ring',
          isActive
            ? 'bg-brand-500/10 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          collapsed && 'justify-center px-2',
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* Active indicator pill */}
          {isActive && (
            <motion.span
              layoutId="sidebar-active-pill"
              className="absolute inset-0 rounded-xl bg-brand-500/10 dark:bg-brand-500/15"
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            />
          )}

          <Icon
            className={cn(
              'relative z-10 h-4.5 w-4.5 shrink-0 transition-colors',
              isActive
                ? 'text-brand-500'
                : 'text-muted-foreground group-hover:text-foreground',
            )}
            aria-hidden
          />

          {!collapsed && (
            <span className="relative z-10 flex-1 truncate">{displayLabel}</span>
          )}

          {!collapsed && badge && (
            <Badge variant="default" className="relative z-10 ml-auto">
              {badge}
            </Badge>
          )}
        </>
      )}
    </RouterNavLink>
  );

  if (collapsed) {
    return <Tooltip content={displayLabel} side="right">{inner}</Tooltip>;
  }

  return inner;
}
