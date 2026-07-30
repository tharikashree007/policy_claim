import { Bell, CheckCheck, Shield, AlertTriangle, FileText, Clock, Info } from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { notificationService } from '@/services/notification.service';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Notification, NotificationType } from '@/types';
import { cn } from '@/utils/cn';
import { formatRelativeDate } from '@/utils/format';
import { Button } from '@/components/ui/Button';

// Map notification type → icon + color
const typeConfig: Record<NotificationType, { icon: React.ElementType; color: string }> = {
  policy_expiry:    { icon: Shield,        color: 'text-amber-500' },
  premium_due:      { icon: Clock,         color: 'text-rose-500' },
  survey_scheduled: { icon: FileText,      color: 'text-brand-500' },
  claim_approved:   { icon: CheckCheck,    color: 'text-emerald-500' },
  claim_rejected:   { icon: AlertTriangle, color: 'text-red-500' },
  missing_document: { icon: FileText,      color: 'text-amber-500' },
  appeal_deadline:  { icon: AlertTriangle, color: 'text-rose-500' },
  ai_insight:       { icon: Info,          color: 'text-violet-500' },
  system:           { icon: Bell,          color: 'text-muted-foreground' },
};

// Fallback mock notifications when backend isn't connected
const MOCK: Notification[] = [
  { id: '1', type: 'policy_expiry',    title: 'Policy Expiring Soon',    message: 'Your Health Insurance expires in 30 days. Renew now.', is_read: false, created_at: new Date(Date.now() - 3600_000).toISOString(), action_href: '/policies' },
  { id: '2', type: 'premium_due',      title: 'Premium Due Tomorrow',    message: '₹12,500 premium due for Star Health Policy.', is_read: false, created_at: new Date(Date.now() - 7200_000).toISOString() },
  { id: '3', type: 'claim_approved',   title: 'Claim Approved!',         message: 'Claim #CL-2024-0421 has been approved for ₹45,000.', is_read: true,  created_at: new Date(Date.now() - 86400_000).toISOString() },
  { id: '4', type: 'missing_document', title: 'Document Required',       message: 'Upload FIR to continue claim #CL-2024-0418.', is_read: true,  created_at: new Date(Date.now() - 172800_000).toISOString() },
  { id: '5', type: 'ai_insight',       title: 'AI Insight',              message: 'Clause 4.3 in your policy may affect your current claim.', is_read: true, created_at: new Date(Date.now() - 259200_000).toISOString() },
];

function NotificationItem({ n, onMarkRead }: { n: Notification; onMarkRead: (id: string) => void }) {
  const config = typeConfig[n.type] ?? typeConfig.system;
  const Icon = config.icon;

  const inner = (
    <div
      className={cn(
        'flex items-start gap-3 px-4 py-3 transition-colors hover:bg-accent/50 cursor-pointer rounded-xl',
        !n.is_read && 'bg-brand-500/5',
      )}
      onClick={() => !n.is_read && onMarkRead(n.id)}
    >
      <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted', config.color)}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={cn('text-sm font-medium text-foreground leading-snug', !n.is_read && 'font-semibold')}>{n.title}</p>
          {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed line-clamp-2">{n.message}</p>
        <p className="mt-1 text-[10px] text-muted-foreground/60">{formatRelativeDate(n.created_at)}</p>
      </div>
    </div>
  );

  return n.action_href ? <Link to={n.action_href}>{inner}</Link> : inner;
}

export function NotificationBell() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  const { data: notifications = MOCK } = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationService.getNotifications,
    staleTime: 30_000,
    retry: false,
  });

  const markRead = useMutation({
    mutationFn: notificationService.markRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAll = useMutation({
    mutationFn: notificationService.markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          className="relative flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`${unreadCount} unread notifications`}
        >
          <Bell className="h-4.5 w-4.5" />
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.span
                key="badge"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="absolute -right-0.5 -top-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[360px] rounded-2xl border border-border bg-popover shadow-2xl shadow-black/10 backdrop-blur-xl animate-fade-in"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
            <div>
              <p className="font-semibold text-foreground">{t.notifications.title}</p>
              {unreadCount > 0 && (
                <p className="text-xs text-muted-foreground">{unreadCount} {t.notifications.unread}</p>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => markAll.mutate()}
                className="text-xs text-brand-500 hover:text-brand-600"
              >
                {t.notifications.markAllRead}
              </Button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[420px] overflow-y-auto p-1.5">
            {notifications.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                {t.notifications.empty}
              </div>
            ) : (
              notifications.map((n) => (
                <NotificationItem key={n.id} n={n} onMarkRead={(id) => markRead.mutate(id)} />
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-border/50 p-2">
            <Link
              to="/reminders"
              className="flex w-full items-center justify-center rounded-xl py-2 text-xs text-brand-500 transition-colors hover:bg-accent"
            >
              {t.notifications.viewReminders}
            </Link>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
