import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Shield, FileText, AlertTriangle, Clock, TrendingUp,
  Plus, ChevronRight, Bell, BarChart3, CheckCircle2, XCircle,
  Activity, Upload,
} from 'lucide-react';
import {
  AreaChart, Area, ResponsiveContainer, XAxis, YAxis,
  Tooltip as RechartTooltip, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { analyticsService } from '@/services/analytics.service';
import { policyService } from '@/services/policy.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/utils/cn';
import { formatRelativeDate } from '@/utils/format';

// ── Mock data (shown when backend unavailable) ────────────────────────────────
const MOCK_STATS = { total_policies: 4, active_claims: 2, upcoming_deadlines: 3, risk_alerts: 1, expiring_policies: 1, pending_documents: 5 };

const MOCK_CLAIM_DATA = [
  { month: 'Jan', submitted: 1, approved: 0, rejected: 0 },
  { month: 'Feb', submitted: 2, approved: 1, rejected: 0 },
  { month: 'Mar', submitted: 1, approved: 2, rejected: 1 },
  { month: 'Apr', submitted: 3, approved: 1, rejected: 0 },
  { month: 'May', submitted: 2, approved: 3, rejected: 1 },
  { month: 'Jun', submitted: 4, approved: 2, rejected: 0 },
];

const MOCK_COVERAGE = [
  { type: 'Health', value: 40, color: '#3b82f6' },
  { type: 'Auto',   value: 25, color: '#8b5cf6' },
  { type: 'Home',   value: 20, color: '#10b981' },
  { type: 'Life',   value: 15, color: '#f59e0b' },
];

const MOCK_POLICIES = [
  { id: '1', name: 'Star Health Premium', insurer: 'Star Health', policy_number: 'SH-2024-001', status: 'active', expiry_date: '2025-03-15', risk_level: 'low', coverage_amount: 500000 },
  { id: '2', name: 'HDFC ERGO Car Insurance', insurer: 'HDFC ERGO', policy_number: 'HD-2024-042', status: 'active', expiry_date: '2025-01-20', risk_level: 'medium', coverage_amount: 800000 },
  { id: '3', name: 'LIC Term Life', insurer: 'LIC of India', policy_number: 'LIC-2023-887', status: 'expiring_soon', expiry_date: '2024-12-31', risk_level: 'high', coverage_amount: 2000000 },
];

const MOCK_ACTIVITY = [
  { id: '1', type: 'claim_approved',   title: 'Claim Approved',          sub: 'Claim #CL-2024-042 for ₹45,000', time: new Date(Date.now() - 3600_000).toISOString() },
  { id: '2', type: 'document_upload',  title: 'Document Uploaded',       sub: 'FIR uploaded for claim #CL-2024-038', time: new Date(Date.now() - 7200_000).toISOString() },
  { id: '3', type: 'policy_expiry',    title: 'Policy Expiring Soon',     sub: 'LIC Term Life expires in 30 days', time: new Date(Date.now() - 86400_000).toISOString() },
  { id: '4', type: 'premium_due',      title: 'Premium Due',             sub: '₹12,500 due for Star Health', time: new Date(Date.now() - 172800_000).toISOString() },
  { id: '5', type: 'ai_analysis',      title: 'AI Analysis Complete',    sub: 'Policy workspace ready', time: new Date(Date.now() - 259200_000).toISOString() },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
const riskColors: Record<string, string> = { low: 'success', medium: 'warning', high: 'destructive', critical: 'destructive' };
const statusColors: Record<string, string> = { active: 'success', expiring_soon: 'warning', expired: 'destructive', pending: 'secondary' };

const activityIcons: Record<string, { icon: React.ElementType; color: string }> = {
  claim_approved:   { icon: CheckCircle2, color: 'text-emerald-500' },
  document_upload:  { icon: Upload,       color: 'text-brand-500' },
  policy_expiry:    { icon: Clock,        color: 'text-amber-500' },
  premium_due:      { icon: AlertTriangle,color: 'text-rose-500' },
  ai_analysis:      { icon: Activity,     color: 'text-violet-500' },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.5 } }),
};

// ── Component ─────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  
  const hour = new Date().getHours();
  const greeting = hour < 12 ? t.dashboard.goodMorning : hour < 17 ? t.dashboard.goodAfternoon : t.dashboard.goodEvening;

  const statCards = (stats: typeof MOCK_STATS) => [
    { label: t.dashboard.totalPolicies,       value: stats.total_policies,       icon: Shield,        color: 'from-brand-500 to-brand-700',     glow: 'shadow-brand-500/20',    href: '/policies' },
    { label: t.dashboard.activeClaims,        value: stats.active_claims,        icon: FileText,      color: 'from-amber-500 to-orange-600',    glow: 'shadow-amber-500/20',    href: '/claims' },
    { label: t.dashboard.upcomingDeadlines,   value: stats.upcoming_deadlines,   icon: Clock,         color: 'from-violet-500 to-purple-600',   glow: 'shadow-violet-500/20',   href: '/reminders' },
    { label: t.dashboard.riskAlerts,          value: stats.risk_alerts,          icon: AlertTriangle, color: 'from-rose-500 to-red-600',        glow: 'shadow-rose-500/20',     href: '/reminders' },
    { label: t.dashboard.expiringPolicies,    value: stats.expiring_policies,    icon: TrendingUp,    color: 'from-emerald-500 to-teal-600',    glow: 'shadow-emerald-500/20',  href: '/policies' },
    { label: t.dashboard.pendingDocuments,    value: stats.pending_documents,    icon: BarChart3,     color: 'from-cyan-500 to-sky-600',        glow: 'shadow-cyan-500/20',     href: '/claims' },
  ];

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: analyticsService.getDashboardStats,
    retry: false,
    placeholderData: MOCK_STATS,
  });

  const { data: analyticsData, isLoading: analyticsLoading } = useQuery({
    queryKey: ['analytics-data'],
    queryFn: analyticsService.getAnalyticsData,
    retry: false,
    placeholderData: { claim_progress: MOCK_CLAIM_DATA, coverage_distribution: MOCK_COVERAGE, risk_distribution: [], policy_expiry_timeline: [] },
  });

  const { data: policies, isLoading: policiesLoading } = useQuery({
    queryKey: ['policies'],
    queryFn: policyService.getPolicies,
    retry: 1,
  });

  const displayStats = {
    ...(stats ?? MOCK_STATS),
    total_policies: policies?.length ?? (stats?.total_policies ?? MOCK_STATS.total_policies),
  };
  const claimData = analyticsData?.claim_progress ?? MOCK_CLAIM_DATA;
  const coverageData = analyticsData?.coverage_distribution ?? MOCK_COVERAGE;

  return (
    <div className="flex flex-col gap-8 p-6 md:p-8">
      {/* ── Welcome ──────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-4">
          <Avatar name={user?.full_name ?? 'User'} size="lg" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {greeting}, {user?.full_name?.split(' ')[0] ?? 'there'} 👋
            </h1>
            <p className="text-sm text-muted-foreground">
              {t.dashboard.subtitle}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link to="/reminders">
              <Bell className="h-4 w-4" />
              {t.nav.reminders}
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/policies/upload">
              <Plus className="h-4 w-4" />
              {t.nav.uploadPolicy}
            </Link>
          </Button>
        </div>
      </motion.div>

      {/* ── Stat Cards ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {statsLoading
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
          : statCards(displayStats).map(({ label, value, icon: Icon, color, glow, href }, i) => (
            <motion.div key={label} custom={i} variants={cardVariants} initial="hidden" animate="visible">
              <Link to={href}>
                <Card hover className={cn('group p-5 transition-all hover:shadow-lg', `hover:${glow}`)}>
                  <div className={cn('mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br shadow-md transition-transform group-hover:scale-110', color)}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <p className="text-2xl font-bold text-foreground">{value}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground leading-tight">{label}</p>
                </Card>
              </Link>
            </motion.div>
          ))}
      </div>

      {/* ── Charts row ───────────────────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Claim trend chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t.dashboard.claimActivity}</CardTitle>
            <p className="text-sm text-muted-foreground">{t.dashboard.claimActivitySub}</p>
          </CardHeader>
          <CardContent>
            {analyticsLoading ? (
              <Skeleton className="h-52" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={claimData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradSubmitted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradApproved" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <RechartTooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}
                    cursor={{ stroke: 'hsl(var(--border))', strokeWidth: 1 }}
                  />
                  <Area type="monotone" dataKey="submitted" stroke="#3b82f6" strokeWidth={2} fill="url(#gradSubmitted)" name="Submitted" />
                  <Area type="monotone" dataKey="approved" stroke="#10b981" strokeWidth={2} fill="url(#gradApproved)" name="Approved" />
                  <Area type="monotone" dataKey="rejected" stroke="#ef4444" strokeWidth={2} fill="none" name="Rejected" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Coverage distribution */}
        <Card>
          <CardHeader>
            <CardTitle>{t.dashboard.coverageMix}</CardTitle>
            <p className="text-sm text-muted-foreground">{t.dashboard.coverageMixSub}</p>
          </CardHeader>
          <CardContent>
            {analyticsLoading ? (
              <Skeleton className="h-52" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={coverageData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" nameKey="type" strokeWidth={0}>
                    {coverageData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <RechartTooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }}
                    formatter={(v: number) => [`${v}%`, '']}
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Bottom row ───────────────────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active Policies */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t.dashboard.activePoliciesTitle}</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/policies">{t.common.viewAll} <ChevronRight className="h-3.5 w-3.5" /></Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {policiesLoading
                ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)
                : (policies ?? []).length === 0
                ? (
                  <div className="flex flex-col items-center gap-3 py-8 text-center">
                    <Shield className="h-10 w-10 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">{t.policies.emptyHint}</p>
                    <Button size="sm" asChild>
                      <Link to="/policies/upload"><Plus className="h-4 w-4" />{t.nav.uploadPolicy}</Link>
                    </Button>
                  </div>
                )
                : (policies ?? []).slice(0, 5).map((p, i) => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.07 }}
                  >
                    <Link to={`/policies/${p.id}`} className="flex items-center gap-3 rounded-xl border border-border/40 bg-background/60 p-3.5 transition-colors hover:bg-accent/50 hover:border-border">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500/10 to-brand-700/10 border border-brand-500/20">
                        <Shield className="h-5 w-5 text-brand-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.insurer}{p.policy_number ? ` · ${p.policy_number}` : ''}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <Badge variant={statusColors[p.status] as 'success' | 'warning' | 'destructive'}>{p.status.replace('_', ' ')}</Badge>
                        <Badge variant={riskColors[p.risk_level] as 'success' | 'warning' | 'destructive'} className="text-[10px]">{p.risk_level} risk</Badge>
                      </div>
                    </Link>
                  </motion.div>
                ))
              }
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t.dashboard.recentActivity}</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/policies">{t.common.viewAll} <ChevronRight className="h-3.5 w-3.5" /></Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="relative space-y-0">
              {MOCK_ACTIVITY.map((a, i) => {
                const cfg = activityIcons[a.type] ?? { icon: Activity, color: 'text-muted-foreground' };
                const Icon = cfg.icon;
                return (
                  <motion.div
                    key={a.id}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.07 }}
                    className="flex gap-3 py-3 last:pb-0"
                  >
                    {/* Timeline line */}
                    <div className="relative flex flex-col items-center">
                      <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted', cfg.color)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      {i < MOCK_ACTIVITY.length - 1 && (
                        <div className="mt-1 w-px flex-1 bg-border/60" />
                      )}
                    </div>
                    <div className="flex-1 pb-4">
                      <p className="text-sm font-medium text-foreground">{a.title}</p>
                      <p className="text-xs text-muted-foreground">{a.sub}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground/60">{formatRelativeDate(a.time)}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── AI Companion Banner ───────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-600 to-violet-700 p-6 text-white"
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute right-0 top-0 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
          <div className="absolute bottom-0 left-1/3 h-32 w-32 rounded-full bg-violet-400/10 blur-xl" />
        </div>
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20">
                <Shield className="h-4 w-4" />
              </div>
              <p className="font-semibold">{t.dashboard.aiCompanionTitle}</p>
            </div>
            <p className="mt-1.5 text-sm text-white/70">
              {t.dashboard.aiCompanionSub}
            </p>
          </div>
          <Button variant="glass" className="shrink-0 border-white/25 bg-white/15 hover:bg-white/25" asChild>
            <Link to="/chat">
              {t.dashboard.openAI} <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
