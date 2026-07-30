import { ChevronsLeft, ChevronsRight, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { mainNavItems, bottomNavItems } from './navConfig';
import { NavLink } from './NavLink';
import { Separator } from '@/components/ui/Separator';
import { Button } from '@/components/ui/Button';
import { Tooltip } from '@/components/ui/Tooltip';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';

interface SidebarContentProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onNavClick?: () => void;
}

export function SidebarContent({ isCollapsed, onToggleCollapse, onNavClick }: SidebarContentProps) {
  const { t } = useLanguage();
  const expandLabel = t.common.back;
  const collapseLabel = isCollapsed ? t.nav.dashboard : t.nav.settings;
  return (
    <div className="flex h-full flex-col">
      {/* ── Logo ─────────────────────────────────────────────────────── */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border/50',
          isCollapsed ? 'justify-center px-2' : 'justify-between px-4',
        )}
      >
        {!isCollapsed && (
          <Link
            to="/dashboard"
            onClick={onNavClick}
            className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-md shadow-brand-500/30">
              <Shield className="h-4 w-4 text-white" />
            </span>
            <span className="font-semibold text-foreground">
              Policy<span className="text-brand-500">Lens</span>
            </span>
          </Link>
        )}

        <Tooltip content={isCollapsed ? t.common.next : t.common.close} side="right">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex text-muted-foreground hover:text-foreground"
          >
            {isCollapsed ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <ChevronsLeft className="h-4 w-4" />
            )}
          </Button>
        </Tooltip>
      </div>

      {/* ── Main nav ─────────────────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto px-2 py-4">
        <ul className="space-y-0.5" role="list">
          {mainNavItems.map((item) => (
            <li key={item.href}>
              <NavLink item={item} collapsed={isCollapsed} onClick={onNavClick} />
            </li>
          ))}
        </ul>
      </nav>

      {/* ── Bottom nav ───────────────────────────────────────────────── */}
      <div className="shrink-0 px-2 pb-4">
        <Separator className="mb-3" />
        <ul className="space-y-0.5" role="list">
          {bottomNavItems.map((item) => (
            <li key={item.href}>
              <NavLink item={item} collapsed={isCollapsed} onClick={onNavClick} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
