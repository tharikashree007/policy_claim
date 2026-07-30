import { AnimatePresence, motion } from 'framer-motion';
import { useSidebar } from '@/contexts/SidebarContext';
import { SidebarContent } from './SidebarContent';
import { cn } from '@/utils/cn';

/**
 * Desktop sidebar — permanently visible, collapsible to icon rail.
 * Mobile drawer — slides in from the left via AnimatePresence.
 */
export function Sidebar() {
  const { isOpen, isCollapsed, close, toggleCollapse } = useSidebar();

  return (
    <>
      {/* ── Desktop sidebar ──────────────────────────────────────────── */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 h-screen sticky top-0',
          'border-r border-border/60 bg-background/80 backdrop-blur-xl',
          'transition-[width] duration-300 ease-in-out',
          isCollapsed ? 'w-[64px]' : 'w-[240px]',
        )}
        aria-label="Main navigation"
      >
        <SidebarContent
          isCollapsed={isCollapsed}
          onToggleCollapse={toggleCollapse}
        />
      </aside>

      {/* ── Mobile overlay backdrop ───────────────────────────────────── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
            onClick={close}
            aria-hidden
          />
        )}
      </AnimatePresence>

      {/* ── Mobile drawer ────────────────────────────────────────────── */}
      <AnimatePresence>
        {isOpen && (
          <motion.aside
            key="mobile-drawer"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed inset-y-0 left-0 z-50 w-[260px] lg:hidden border-r border-border/60 bg-background"
            aria-label="Main navigation"
          >
            <SidebarContent
              isCollapsed={false}
              onToggleCollapse={toggleCollapse}
              onNavClick={close}
            />
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
