import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, Plus, Search, AlertTriangle, Clock, ChevronRight, Flag } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { claimService } from '@/services/claim.service';
import type { Claim } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { Progress } from '@/components/ui/Progress';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';
import { formatRelativeDate } from '@/utils/format';

const MOCK_CLAIMS: Claim[] = [
  { id: 'c1', policy_id: '1', claim_number: 'CL-2024-042', title: 'Knee Surgery – Apollo Hospital', description: 'Arthroscopic knee surgery for meniscus tear.', status: 'under_review', claim_amount: 95000, incident_date: '2024-10-20', incident_location: 'Apollo Hospital, Chennai', reported_date: '2024-10-21', risk_score: 65, estimated_completion: '2024-11-30', required_documents: [{ id: 'd1', name: 'Hospital Bills', type: 'bill', status: 'uploaded', required: true }, { id: 'd2', name: 'Discharge Summary', type: 'medical', status: 'uploaded', required: true }, { id: 'd3', name: 'Prescription', type: 'medical', status: 'pending', required: true }], timeline: [], created_at: '2024-10-21T10:00:00Z', updated_at: '2024-11-01T10:00:00Z' },
  { id: 'c2', policy_id: '2', claim_number: 'CL-2024-038', title: 'Vehicle Accident – OMR Road', description: 'Rear-end collision on OMR Road.', status: 'documents_uploaded', claim_amount: 45000, incident_date: '2024-09-15', reported_date: '2024-09-16', risk_score: 35, required_documents: [{ id: 'd4', name: 'FIR', type: 'legal', status: 'uploaded', required: true }, { id: 'd5', name: 'Driving License', type: 'id', status: 'uploaded', required: true }, { id: 'd6', name: 'RC Book', type: 'id', status: 'uploaded', required: true }, { id: 'd7', name: 'Repair Estimate', type: 'estimate', status: 'pending', required: true }], timeline: [], created_at: '2024-09-16T10:00:00Z', updated_at: '2024-10-01T10:00:00Z' },
  { id: 'c3', policy_id: '1', claim_number: 'CL-2024-018', title: 'Emergency Appendectomy', description: 'Emergency surgery at MIOT Hospital.', status: 'approved', claim_amount: 42000, approved_amount: 38500, incident_date: '2024-07-15', reported_date: '2024-07-16', risk_score: 20, required_documents: [], timeline: [], created_at: '2024-07-16T10:00:00Z', updated_at: '2024-08-01T10:00:00Z' },
];

const STATUS_CONFIG: Record<string, { label: string; variant: 'success' | 'warning' | 'destructive' | 'secondary' | 'default'; progress: number }> = {
  draft:              { label: 'Draft',             variant: 'secondary',    progress: 0 },
  accident_reported:  { label: 'Accident Reported', variant: 'warning',      progress: 20 },
  documents_uploaded: { label: 'Docs Uploaded',     variant: 'default',      progress: 40 },
  survey_scheduled:   { label: 'Survey Scheduled',  variant: 'default',      progress: 60 },
  under_review:       { label: 'Under Review',      variant: 'default',      progress: 80 },
  approved:           { label: 'Approved',          variant: 'success',      progress: 100 },
  rejected:           { label: 'Rejected',          variant: 'destructive',  progress: 100 },
  appeal_submitted:   { label: 'Appeal Submitted',  variant: 'warning',      progress: 90 },
  closed:             { label: 'Closed',            variant: 'secondary',    progress: 100 },
};

function ClaimCard({ claim, index }: { claim: Claim; index: number }) {
  const { t, isTamil } = useLanguage();
  const c = t.claims;
  const sc = STATUS_CONFIG[claim.status] ?? STATUS_CONFIG.draft;
  const pendingDocs = claim.required_documents.filter((d) => d.status === 'pending').length;

  const statusLabels: Record<string, string> = {
    draft: c.draft, accident_reported: c.accidentReported, documents_uploaded: c.docsUploaded,
    survey_scheduled: c.surveyScheduled, under_review: c.underReview, approved: c.approved,
    rejected: c.rejected, appeal_submitted: c.appealSubmitted, closed: c.closed,
  };

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.07 }}>
      <Link to={`/claims/${claim.id}`}>
        <Card hover className="group p-5 transition-all hover:shadow-xl">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10">
                <FileText className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="font-semibold text-foreground leading-snug">{claim.title}</p>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">{claim.claim_number}</p>
              </div>
            </div>
            <Badge variant={sc.variant} className="shrink-0">{sc.label}</Badge>
          </div>

          <Progress value={sc.progress} size="sm" className="mb-4"
            indicatorClassName={claim.status === 'approved' ? 'from-emerald-500 to-teal-600' : claim.status === 'rejected' ? 'from-rose-500 to-red-600' : undefined} />

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-lg bg-muted/40 p-2.5">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Claim Amount</p>
              <p className="text-sm font-bold text-foreground">₹{claim.claim_amount?.toLocaleString('en-IN') ?? '—'}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-2.5">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{claim.approved_amount ? 'Approved' : 'Incident Date'}</p>
              <p className="text-sm font-bold text-foreground">{claim.approved_amount ? `₹${claim.approved_amount.toLocaleString('en-IN')}` : formatRelativeDate(claim.incident_date)}</p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              {pendingDocs > 0 && (
                <span className="flex items-center gap-1 text-amber-500 font-medium">
                  <AlertTriangle className="h-3.5 w-3.5" /> {pendingDocs} doc{pendingDocs > 1 ? 's' : ''} pending
                </span>
              )}
              {claim.risk_score !== undefined && (
                <span className="flex items-center gap-1">
                  Risk: <span className={cn('font-semibold', claim.risk_score > 70 ? 'text-rose-500' : claim.risk_score > 40 ? 'text-amber-500' : 'text-emerald-500')}>{claim.risk_score}</span>
                </span>
              )}
            </div>
            <span className="flex items-center gap-1 text-brand-500 font-medium group-hover:gap-2 transition-all">
              View details <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Card>
      </Link>
    </motion.div>
  );
}

export default function ClaimsPage() {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const { data: claims, isLoading } = useQuery({
    queryKey: ['claims'],
    queryFn: () => claimService.getClaims(),
    retry: false,
  });

  const allClaims = claims ?? MOCK_CLAIMS;

  const filtered = (allClaims).filter((c) => {
    if (search && !c.title.toLowerCase().includes(search.toLowerCase()) && !c.claim_number.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatus !== 'all' && c.status !== filterStatus) return false;
    return true;
  });

  const stats = {
    total: filtered.length,
    active: filtered.filter((c) => !['approved','rejected','closed'].includes(c.status)).length,
    approved: filtered.filter((c) => c.status === 'approved').length,
    pending: filtered.filter((c) => c.required_documents.some((d) => d.status === 'pending')).length,
  };

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Claims</h1>
          <p className="mt-1 text-sm text-muted-foreground">Track and manage all your insurance claims</p>
        </div>
        <Button asChild>
          <Link to="/claims/new"><Flag className="h-4 w-4" />Report Accident</Link>
        </Button>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: 'Total Claims', value: stats.total, color: 'text-foreground' },
          { label: 'Active', value: stats.active, color: 'text-brand-500' },
          { label: 'Approved', value: stats.approved, color: 'text-emerald-500' },
          { label: 'Docs Pending', value: stats.pending, color: 'text-amber-500' },
        ].map(({ label, value, color }, i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className="p-4 text-center">
              <p className={cn('text-2xl font-black', color)}>{value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px]">
          <Input placeholder="Search claims..." value={search} onChange={(e) => setSearch(e.target.value)} leftIcon={<Search className="h-4 w-4" />} />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus} className="w-44"
          options={[{ value: 'all', label: 'All Statuses' }, { value: 'under_review', label: 'Under Review' }, { value: 'documents_uploaded', label: 'Docs Uploaded' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }]} />
      </div>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<FileText className="h-8 w-8" />} title="No claims found" description="Report an accident to start your first claim." action={<Button asChild><Link to="/claims/new"><Flag className="h-4 w-4" />Report Accident</Link></Button>} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c, i) => <ClaimCard key={c.id} claim={c} index={i} />)}
        </div>
      )}
    </div>
  );
}
