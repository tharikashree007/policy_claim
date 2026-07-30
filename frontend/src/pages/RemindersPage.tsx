import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Calendar, List, X, Clock, Shield, FileText, Scale, RefreshCw } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { reminderService } from '@/services/reminder.service';
import type { Reminder, ReminderType } from '@/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';

const MOCK_REMINDERS: Reminder[] = [
  { id: 'r1', title: 'Medical Survey – Knee Claim', description: 'Medical survey for claim CL-2024-042 scheduled at Apollo Hospital, Chennai.', reminder_type: 'survey_date', due_date: new Date(Date.now() + 86400_000).toISOString(), urgency: 'red', is_read: false, is_dismissed: false, policy_id: '1', created_at: new Date().toISOString() },
  { id: 'r2', title: 'Premium Due – Star Health', description: '₹12,500 annual premium due for Star Health Premium Plan.', reminder_type: 'premium_due', due_date: new Date(Date.now() + 5 * 86400_000).toISOString(), urgency: 'yellow', is_read: false, is_dismissed: false, policy_id: '1', created_at: new Date().toISOString() },
  { id: 'r3', title: 'Appeal Deadline – CL-018', description: 'Last date to file appeal for rejected claim CL-2024-018.', reminder_type: 'appeal_deadline', due_date: new Date(Date.now() + 3 * 86400_000).toISOString(), urgency: 'red', is_read: false, is_dismissed: false, created_at: new Date().toISOString() },
  { id: 'r4', title: 'Document Submission – FIR', description: 'Upload FIR for claim CL-2024-038 to continue processing.', reminder_type: 'document_submission', due_date: new Date(Date.now() + 7 * 86400_000).toISOString(), urgency: 'yellow', is_read: true, is_dismissed: false, created_at: new Date().toISOString() },
  { id: 'r5', title: 'Policy Renewal – LIC Term Life', description: 'Your LIC Jeevan Anand policy expires on Dec 31, 2024.', reminder_type: 'policy_expiry', due_date: new Date(Date.now() + 20 * 86400_000).toISOString(), urgency: 'yellow', is_read: true, is_dismissed: false, created_at: new Date().toISOString() },
  { id: 'r6', title: 'Court Hearing – Arbitration', description: 'Arbitration hearing for HDFC ERGO notice at Chennai Consumer Forum.', reminder_type: 'court_hearing', due_date: new Date(Date.now() + 14 * 86400_000).toISOString(), urgency: 'red', is_read: false, is_dismissed: false, created_at: new Date().toISOString() },
];

const TYPE_ICONS: Record<ReminderType, React.ElementType> = {
  policy_expiry: Shield, premium_due: RefreshCw, survey_date: Calendar,
  document_submission: FileText, appeal_deadline: Clock, court_hearing: Scale,
  renewal: RefreshCw, custom: Bell,
};

function getDaysLeft(date: string) {
  return Math.ceil((new Date(date).getTime() - Date.now()) / 86400_000);
}

function ReminderCard({ reminder, onDismiss }: { reminder: Reminder; onDismiss: (id: string) => void }) {
  const { t } = useLanguage();
  const r = t.reminders;
  const URGENCY_CONFIG = {
    red:    { border: 'border-l-rose-500',    bg: 'bg-rose-500/5',    dot: 'bg-rose-500',    label: r.urgent,   textColor: 'text-rose-600 dark:text-rose-400' },
    yellow: { border: 'border-l-amber-500',   bg: 'bg-amber-500/5',   dot: 'bg-amber-500',   label: r.dueSoon,  textColor: 'text-amber-600 dark:text-amber-400' },
    green:  { border: 'border-l-emerald-500', bg: 'bg-emerald-500/5', dot: 'bg-emerald-500', label: r.normal,   textColor: 'text-emerald-600 dark:text-emerald-400' },
  };
  const uc = URGENCY_CONFIG[reminder.urgency];
  const Icon = TYPE_ICONS[reminder.reminder_type] ?? Bell;
  const daysLeft = getDaysLeft(reminder.due_date);

  const daysText = daysLeft === 0 ? r.today
    : daysLeft === 1 ? r.tomorrow
    : daysLeft < 0 ? `${Math.abs(daysLeft)} ${r.daysOverdue}`
    : r.inDays.replace('{n}', String(daysLeft));

  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, scale: 0.95 }}>
      <div className={cn('rounded-2xl border border-l-4 p-5 transition-colors', uc.border, uc.bg, reminder.is_read && 'opacity-70')}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl mt-0.5', uc.bg)}>
              <Icon className={cn('h-5 w-5', uc.textColor)} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className={cn('text-sm font-semibold', reminder.is_read ? 'text-muted-foreground' : 'text-foreground')}>{reminder.title}</p>
                {!reminder.is_read && <span className={cn('h-2 w-2 rounded-full shrink-0', uc.dot)} />}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{reminder.description}</p>
              <div className="mt-2 flex items-center gap-3">
                <Badge variant={reminder.urgency === 'red' ? 'destructive' : reminder.urgency === 'yellow' ? 'warning' : 'success'} className="text-[10px]">
                  {uc.label}
                </Badge>
                <span className={cn('text-xs font-medium', uc.textColor)}>{daysText}</span>
                <span className="text-xs text-muted-foreground">{new Date(reminder.due_date).toLocaleDateString('en-IN')}</span>
              </div>
            </div>
          </div>
          <button onClick={() => onDismiss(reminder.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export default function RemindersPage() {
  const { t } = useLanguage();
  const r = t.reminders;
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [filter, setFilter] = useState<'all' | 'red' | 'yellow' | 'green'>('all');
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const { data: reminders = MOCK_REMINDERS } = useQuery({
    queryKey: ['reminders'],
    queryFn: reminderService.getReminders,
    retry: false,
    placeholderData: MOCK_REMINDERS,
  });

  const visible = reminders.filter(rem => !dismissed.has(rem.id) && !rem.is_dismissed && (filter === 'all' || rem.urgency === filter));
  const stats = {
    red: visible.filter(rem => rem.urgency === 'red').length,
    yellow: visible.filter(rem => rem.urgency === 'yellow').length,
    green: visible.filter(rem => rem.urgency === 'green').length,
  };

  const filterButtons = [
    { key: 'all',    label: r.all },
    { key: 'red',    label: `🔴 ${r.urgent}` },
    { key: 'yellow', label: `🟡 ${r.dueSoon}` },
    { key: 'green',  label: `🟢 ${r.normal}` },
  ];

  const statCards = [
    { label: r.urgent,  value: stats.red,    color: 'text-rose-500',    border: 'border-rose-500/20' },
    { label: r.dueSoon, value: stats.yellow, color: 'text-amber-500',   border: 'border-amber-500/20' },
    { label: r.normal,  value: stats.green,  color: 'text-emerald-500', border: 'border-emerald-500/20' },
  ];

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{r.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{r.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant={view === 'list' ? 'secondary' : 'ghost'} size="icon" onClick={() => setView('list')} aria-label={r.listView}><List className="h-4 w-4" /></Button>
          <Button variant={view === 'calendar' ? 'secondary' : 'ghost'} size="icon" onClick={() => setView('calendar')} aria-label={r.calendarView}><Calendar className="h-4 w-4" /></Button>
        </div>
      </motion.div>

      <div className="grid grid-cols-3 gap-4">
        {statCards.map(({ label, value, color, border }) => (
          <motion.div key={label} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <Card className={cn('p-4 text-center border', border)}>
              <p className={cn('text-3xl font-black', color)}>{value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {filterButtons.map(({ key, label }) => (
          <button key={key} onClick={() => setFilter(key as typeof filter)}
            className={cn('rounded-lg px-3 py-1.5 text-sm transition-colors', filter === key ? 'bg-brand-500 text-white' : 'border border-border text-muted-foreground hover:bg-accent hover:text-foreground')}>
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={<Bell className="h-8 w-8" />} title={r.allCaughtUp} description={r.allCaughtUpHint} />
      ) : (
        <div className="space-y-3">
          {visible.sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime()).map(rem => (
            <ReminderCard key={rem.id} reminder={rem} onDismiss={id => setDismissed(p => new Set([...p, id]))} />
          ))}
        </div>
      )}
    </div>
  );
}
