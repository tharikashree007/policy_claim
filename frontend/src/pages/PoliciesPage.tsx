import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Plus, Search, Calendar, ChevronRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { policyService } from '@/services/policy.service';
import type { Policy, PolicyStatus, RiskLevel } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';
import { formatRelativeDate } from '@/utils/format';

// ── Mock data ─────────────────────────────────────────────────────────────────
const MOCK_POLICIES: Policy[] = [
  { id: '1', session_id: 's1', name: 'Star Health Premium Plan', insurer: 'Star Health Insurance', policy_number: 'SH-2024-001', policy_type: 'health', status: 'active', coverage_amount: 500000, premium_amount: 12500, premium_frequency: 'annual', start_date: '2024-03-15', expiry_date: '2025-03-15', nominee: 'Raj Kumar', risk_level: 'low', created_at: '2024-03-15T10:00:00Z', updated_at: '2024-11-01T10:00:00Z' },
  { id: '2', session_id: 's2', name: 'HDFC ERGO Comprehensive Car', insurer: 'HDFC ERGO', policy_number: 'HD-2024-042', policy_type: 'auto', status: 'active', coverage_amount: 800000, premium_amount: 18000, premium_frequency: 'annual', start_date: '2024-01-20', expiry_date: '2025-01-20', risk_level: 'medium', created_at: '2024-01-20T10:00:00Z', updated_at: '2024-10-20T10:00:00Z' },
  { id: '3', session_id: 's3', name: 'LIC Jeevan Anand Term Life', insurer: 'LIC of India', policy_number: 'LIC-2023-887', policy_type: 'life', status: 'expiring_soon', coverage_amount: 2000000, premium_amount: 25000, premium_frequency: 'annual', start_date: '2023-12-31', expiry_date: '2024-12-31', nominee: 'Priya Kumar', risk_level: 'high', created_at: '2023-12-31T10:00:00Z', updated_at: '2024-11-15T10:00:00Z' },
  { id: '4', session_id: 's4', name: 'Bajaj Home Shield Policy', insurer: 'Bajaj Allianz', policy_number: 'BA-2024-215', policy_type: 'home', status: 'active', coverage_amount: 1500000, premium_amount: 8500, premium_frequency: 'annual', start_date: '2024-05-01', expiry_date: '2025-05-01', risk_level: 'low', created_at: '2024-05-01T10:00:00Z', updated_at: '2024-10-01T10:00:00Z' },
];

const statusVariants: Record<PolicyStatus, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  active: 'success', expiring_soon: 'warning', expired: 'destructive', pending: 'secondary', cancelled: 'destructive',
};
const riskVariants: Record<RiskLevel, 'success' | 'warning' | 'destructive'> = {
  low: 'success', medium: 'warning', high: 'destructive', critical: 'destructive',
};
const policyEmoji: Record<string, string> = { health: '🏥', auto: '🚗', home: '🏠', life: '💙', commercial: '🏢', liability: '⚖️', travel: '✈️', other: '📋' };
const typeGradients: Record<string, string> = { health: 'from-rose-500 to-pink-600', auto: 'from-amber-500 to-orange-600', home: 'from-emerald-500 to-teal-600', life: 'from-brand-500 to-brand-700', commercial: 'from-violet-500 to-purple-600', liability: 'from-slate-500 to-gray-600', travel: 'from-cyan-500 to-sky-600', other: 'from-gray-400 to-gray-600' };

function formatCurrency(n: number) {
  return n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : `₹${n.toLocaleString('en-IN')}`;
}

// ── Policy Card ───────────────────────────────────────────────────────────────
function PolicyCard({ policy, index }: { policy: Policy; index: number }) {
  const { t, isTamil } = useLanguage();
  const p = t.policies;
  const sv = statusVariants[policy.status] ?? 'secondary';
  const rv = riskVariants[policy.risk_level] ?? 'success';
  const grad = typeGradients[policy.policy_type] ?? typeGradients.other;
  const emoji = policyEmoji[policy.policy_type] ?? '📋';
  const daysLeft = Math.ceil((new Date(policy.expiry_date).getTime() - Date.now()) / 86400_000);

  // Status labels
  const statusLabel: Record<PolicyStatus, string> = {
    active: p.active, expiring_soon: p.expiringSoon, expired: p.expired, pending: p.pending, cancelled: p.cancelled,
  };
  const riskLabel: Record<RiskLevel, string> = {
    low: p.lowRisk, medium: p.mediumRisk, high: p.highRisk, critical: p.critical,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link to={`/policies/${policy.id}`}>
        <Card hover className="group overflow-hidden transition-all hover:shadow-xl">
          <div className={cn('h-2 w-full bg-gradient-to-r', grad)} />
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl bg-gradient-to-br shadow-md', grad)}>
                  {emoji}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-foreground leading-snug truncate max-w-[180px]">{policy.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{policy.insurer}</p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <Badge variant={sv} className="text-[10px]">{statusLabel[policy.status]}</Badge>
                <Badge variant={rv} className="text-[10px]">{riskLabel[policy.risk_level]}</Badge>
              </div>
            </div>

            <p className="mt-3 text-xs text-muted-foreground font-mono bg-muted/50 rounded-lg px-2.5 py-1.5 inline-block">
              {policy.policy_number}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted/40 p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{p.coverage}</p>
                <p className="mt-0.5 text-sm font-bold text-foreground">{formatCurrency(policy.coverage_amount)}</p>
              </div>
              <div className="rounded-xl bg-muted/40 p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{p.premium}</p>
                <p className="mt-0.5 text-sm font-bold text-foreground">
                  {formatCurrency(policy.premium_amount)}
                  <span className="text-[10px] font-normal text-muted-foreground">/{policy.premium_frequency === 'annual' ? (isTamil ? 'ஆண்டு' : 'yr') : (isTamil ? 'மாதம்' : 'mo')}</span>
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                {daysLeft > 0 ? (
                  <span className={cn(daysLeft <= 30 ? 'text-amber-500 font-medium' : '')}>
                    {p.expiresLabel} {formatRelativeDate(policy.expiry_date)}
                  </span>
                ) : (
                  <span className="text-destructive font-medium">{p.expired}</span>
                )}
              </div>
              <span className="flex items-center gap-1 text-xs text-brand-500 font-medium transition-all group-hover:gap-2">
                {p.openWorkspace} <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </Card>
      </Link>
    </motion.div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function PoliciesPage() {
  const { t, isTamil } = useLanguage();
  const p = t.policies;
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [sortBy, setSortBy] = useState('name');

  const { data: policies, isLoading } = useQuery({
    queryKey: ['policies'],
    queryFn: policyService.getPolicies,
    retry: 1,
  });

  const displayPolicies = (policies ?? [])
    .filter((pol) => {
      const q = search.toLowerCase();
      if (q && !pol.name.toLowerCase().includes(q) && !pol.insurer.toLowerCase().includes(q) && !pol.policy_number.toLowerCase().includes(q)) return false;
      if (filterStatus !== 'all' && pol.status !== filterStatus) return false;
      if (filterType !== 'all' && pol.policy_type !== filterType) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'expiry') return new Date(a.expiry_date).getTime() - new Date(b.expiry_date).getTime();
      if (sortBy === 'coverage') return b.coverage_amount - a.coverage_amount;
      if (sortBy === 'risk') return ['critical','high','medium','low'].indexOf(a.risk_level) - ['critical','high','medium','low'].indexOf(b.risk_level);
      return a.name.localeCompare(b.name);
    });

  const count = displayPolicies.length;

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{p.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {count} {count === 1 ? p.policy : p.policyPlural} — {p.subtitle}
          </p>
        </div>
        <Button asChild>
          <Link to="/policies/upload">
            <Plus className="h-4 w-4" /> {p.uploadNew}
          </Link>
        </Button>
      </motion.div>

      {/* Filters */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}
        className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder={p.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus} className="w-40"
          options={[
            { value: 'all', label: p.allStatuses },
            { value: 'active', label: p.active },
            { value: 'expiring_soon', label: p.expiringSoon },
            { value: 'expired', label: p.expired },
          ]} />
        <Select value={filterType} onValueChange={setFilterType} className="w-36"
          options={[
            { value: 'all', label: p.allTypes },
            { value: 'health', label: `🏥 ${isTamil ? 'உடல்நலம்' : 'Health'}` },
            { value: 'auto', label: `🚗 ${isTamil ? 'வாகனம்' : 'Auto'}` },
            { value: 'home', label: `🏠 ${isTamil ? 'வீடு' : 'Home'}` },
            { value: 'life', label: `💙 ${isTamil ? 'ஆயுள்' : 'Life'}` },
          ]} />
        <Select value={sortBy} onValueChange={setSortBy} className="w-40"
          options={[
            { value: 'name', label: isTamil ? 'வரிசை: பெயர்' : 'Sort: Name' },
            { value: 'expiry', label: isTamil ? 'வரிசை: காலாவதி' : 'Sort: Expiry' },
            { value: 'coverage', label: isTamil ? 'வரிசை: கவரேஜ்' : 'Sort: Coverage' },
            { value: 'risk', label: isTamil ? 'வரிசை: ஆபத்து' : 'Sort: Risk' },
          ]} />
      </motion.div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : displayPolicies.length === 0 ? (
        <EmptyState
          icon={<Shield className="h-8 w-8" />}
          title={p.noResults}
          description={search ? p.noResultsHint : p.emptyHint}
          action={<Button asChild><Link to="/policies/upload"><Plus className="h-4 w-4" />{p.uploadNew}</Link></Button>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {displayPolicies.map((policy, i) => (
            <PolicyCard key={policy.id} policy={policy} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
