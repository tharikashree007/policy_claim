import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, X, Clock, AlertTriangle, CheckCircle2,
  Lightbulb, Shield, ChevronRight, ChevronDown, ChevronUp,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { Badge } from '@/components/ui/Badge';
import type { Policy } from '@/types';

interface CompanionItem {
  id: string;
  type: 'deadline' | 'action' | 'insight' | 'warning';
  title: string;
  body: string;
  urgency: 'red' | 'yellow' | 'green' | 'blue';
  daysLeft?: number;
}

const TYPE_ICON = {
  deadline: Clock,
  action: ChevronRight,
  insight: Lightbulb,
  warning: AlertTriangle,
};

const URGENCY_CARD: Record<string, string> = {
  red:    'border-l-rose-500 bg-rose-500/5',
  yellow: 'border-l-amber-500 bg-amber-500/5',
  green:  'border-l-emerald-500 bg-emerald-500/5',
  blue:   'border-l-brand-500 bg-brand-500/5',
};

const URGENCY_DOT: Record<string, string> = {
  red: 'bg-rose-500', yellow: 'bg-amber-500', green: 'bg-emerald-500', blue: 'bg-brand-500',
};

function buildItems(policy: Policy): CompanionItem[] {
  const daysLeft = Math.ceil((new Date(policy.expiry_date).getTime() - Date.now()) / 86400_000);
  const items: CompanionItem[] = [];

  if (daysLeft <= 30) {
    items.push({ id: 'exp', type: 'warning', title: 'Policy Expiring Soon', body: `Only ${daysLeft} days left. Initiate renewal immediately to avoid a coverage gap.`, urgency: 'red', daysLeft });
  } else if (daysLeft <= 90) {
    items.push({ id: 'exp', type: 'deadline', title: 'Renewal Approaching', body: `${daysLeft} days until expiry. Start renewal 30 days before to avoid lapse.`, urgency: 'yellow', daysLeft });
  }

  items.push(
    { id: 'survey',   type: 'deadline', title: 'Survey Appointment',       body: 'Medical survey for Claim CL-2024-042 at Apollo Hospital on Nov 5.',                    urgency: 'red',    daysLeft: 3  },
    { id: 'docs',     type: 'action',   title: 'Upload Missing Documents',  body: 'Claim CL-2024-042 requires discharge summary and final hospital bill.',                urgency: 'yellow'               },
    { id: 'bonus',    type: 'insight',  title: 'Cumulative Bonus Eligible', body: 'No claims last year — you qualify for a 10% sum insured increase on renewal.',         urgency: 'green'                },
    { id: 'cashless', type: 'insight',  title: 'Cashless Network Tip',      body: 'Apollo, Fortis & Max are in-network. Always call the TPA helpline before admission.',  urgency: 'blue'                 },
  );

  return items;
}

const NEXT_STEPS = [
  'Attend medical survey on Nov 5',
  'Upload discharge summary for CL-042',
  'Initiate renewal 30 days before Mar 15',
];

interface Props {
  policy: Policy;
  onClose?: () => void;
  onToggleCollapse?: () => void;
  collapsed?: boolean;
}

export function AICompanionPanel({ policy, onClose, onToggleCollapse, collapsed }: Props) {
  const items = buildItems(policy);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<string | null>(null);

  const visible = items.filter((i) => !dismissed.has(i.id));
  const urgentCount = visible.filter((i) => i.urgency === 'red').length;

  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="flex flex-col h-full rounded-2xl border border-border/60 bg-card overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border/50 px-4 py-3 bg-gradient-to-r from-brand-500/10 to-violet-500/10 shrink-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-sm shrink-0">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">AI Companion</p>
          <p className="text-[10px] text-muted-foreground truncate">Proactive insights · {policy.name}</p>
        </div>
        <div className="flex items-center gap-1">
          {urgentCount > 0 && (
            <Badge variant="destructive" className="text-[10px] h-5 px-1.5">{urgentCount} urgent</Badge>
          )}
          {onToggleCollapse && (
            <button onClick={onToggleCollapse} className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors">
              {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Policy snapshot */}
      <div className="px-4 py-3 border-b border-border/40 bg-muted/20 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-sm shrink-0">
            {policy.policy_type === 'health' ? '🏥' : policy.policy_type === 'auto' ? '🚗' : policy.policy_type === 'life' ? '💙' : '📋'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-foreground truncate">{policy.name}</p>
            <p className="text-[10px] text-muted-foreground">
              {policy.coverage_amount >= 100000 ? `₹${(policy.coverage_amount / 100000).toFixed(1)}L` : `₹${policy.coverage_amount.toLocaleString()}`} coverage
              {' · '}
              <span className={cn('font-medium', policy.status === 'active' ? 'text-emerald-500' : 'text-amber-500')}>
                {policy.status}
              </span>
            </p>
          </div>
          <Shield className="h-4 w-4 text-brand-500 shrink-0" />
        </div>
      </div>

      {/* Insights list */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 min-h-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1 mb-2">
          {visible.length} Active Insights
        </p>
        <AnimatePresence initial={false}>
          {visible.map((item) => {
            const Icon = TYPE_ICON[item.type];
            const isOpen = expanded === item.id;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.18 }}
                className={cn('relative rounded-xl border border-l-4 p-3 cursor-pointer group', URGENCY_CARD[item.urgency])}
                onClick={() => setExpanded(isOpen ? null : item.id)}
              >
                <div className="flex items-start gap-2.5">
                  <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', URGENCY_DOT[item.urgency])} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Icon className="h-3 w-3 text-muted-foreground shrink-0" />
                      <p className="text-xs font-semibold text-foreground truncate">{item.title}</p>
                      {item.daysLeft !== undefined && (
                        <span className={cn('ml-auto text-[10px] font-bold shrink-0', item.daysLeft <= 7 ? 'text-rose-500' : item.daysLeft <= 30 ? 'text-amber-500' : 'text-emerald-500')}>
                          {item.daysLeft}d
                        </span>
                      )}
                    </div>
                    <AnimatePresence>
                      {isOpen && (
                        <motion.p
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="text-[11px] text-muted-foreground mt-1.5 leading-relaxed overflow-hidden"
                        >
                          {item.body}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setDismissed((p) => new Set([...p, item.id])); }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground p-0.5 rounded shrink-0"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {visible.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
            <p className="text-sm font-medium text-foreground">All clear!</p>
            <p className="text-xs text-muted-foreground mt-1">No pending actions for this policy.</p>
          </div>
        )}
      </div>

      {/* Next Steps */}
      <div className="border-t border-border/50 px-4 py-3 bg-muted/20 shrink-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Recommended Next Steps</p>
        <ol className="space-y-1.5">
          {NEXT_STEPS.map((step, i) => (
            <li key={i} className="flex items-start gap-2 text-[11px] text-muted-foreground">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-brand-600 dark:text-brand-400 font-bold text-[9px]">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>

      {/* Disclaimer */}
      <div className="px-4 py-2 border-t border-border/40 shrink-0">
        <p className="text-[9px] text-muted-foreground/60 text-center leading-relaxed">
          AI insights are informational only. Verify all deadlines with your insurer.
        </p>
      </div>
    </motion.aside>
  );
}
