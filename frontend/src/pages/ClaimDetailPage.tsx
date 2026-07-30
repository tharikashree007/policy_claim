import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Clock, AlertTriangle, Upload, FileText, ChevronRight, Flag, Shield } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Progress } from '@/components/ui/Progress';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/utils/cn';
import { formatRelativeDate } from '@/utils/format';
import { claimService } from '@/services/claim.service';

const CLAIM_STAGES = [
  { id: 'accident_reported',  label: 'Accident Reported',  icon: Flag },
  { id: 'documents_uploaded', label: 'Docs Uploaded',      icon: FileText },
  { id: 'survey_scheduled',   label: 'Survey Scheduled',   icon: Clock },
  { id: 'under_review',       label: 'Under Review',       icon: Shield },
  { id: 'approved',           label: 'Approved',           icon: CheckCircle2 },
];

const MOCK_CLAIM = {
  id: 'c1', policy_id: '1', claim_number: 'CL-2024-042', title: 'Knee Surgery – Apollo Hospital',
  description: 'Arthroscopic knee surgery performed for meniscus tear sustained during a sports activity.',
  status: 'under_review', claim_amount: 95000, incident_date: '2024-10-20',
  incident_location: 'Apollo Hospital, Chennai', reported_date: '2024-10-21',
  risk_score: 65, estimated_completion: '2024-11-30',
  required_documents: [
    { id: 'd1', name: 'Hospital Bills', type: 'bill',    status: 'uploaded',  required: true },
    { id: 'd2', name: 'Discharge Summary', type: 'medical', status: 'uploaded', required: true },
    { id: 'd3', name: 'Prescription',   type: 'medical', status: 'pending',   required: true },
    { id: 'd4', name: 'Doctor Certificate', type: 'medical', status: 'pending', required: false },
  ],
  timeline: [
    { id: 't1', stage: 'accident_reported',  title: 'Accident Reported',    description: 'Knee injury reported. Claim opened.',              timestamp: '2024-10-20T14:30:00Z' },
    { id: 't2', stage: 'documents_uploaded', title: 'Documents Submitted',   description: 'Hospital bills and discharge summary uploaded.',    timestamp: '2024-10-21T11:00:00Z' },
    { id: 't3', stage: 'survey_scheduled',   title: 'Survey Scheduled',     description: 'Medical survey scheduled for Nov 5, 2024.',         timestamp: '2024-10-25T10:00:00Z' },
    { id: 't4', stage: 'under_review',       title: 'Under Insurer Review', description: 'Claim assigned to medical reviewer.',               timestamp: '2024-10-28T09:00:00Z' },
  ],
};

const STATUS_CONFIG: Record<string, { label: string; variant: 'success' | 'warning' | 'destructive' | 'secondary' | 'default' }> = {
  draft:              { label: 'Draft',             variant: 'secondary' },
  accident_reported:  { label: 'Accident Reported', variant: 'warning' },
  documents_uploaded: { label: 'Docs Uploaded',     variant: 'default' },
  survey_scheduled:   { label: 'Survey Scheduled',  variant: 'default' },
  under_review:       { label: 'Under Review',      variant: 'default' },
  approved:           { label: 'Approved',          variant: 'success' },
  rejected:           { label: 'Rejected',          variant: 'destructive' },
  appeal_submitted:   { label: 'Appeal Submitted',  variant: 'warning' },
  closed:             { label: 'Closed',            variant: 'secondary' },
};

export default function ClaimDetailPage() {
  const { claimId } = useParams();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  const { data: claim, isLoading } = useQuery({
    queryKey: ['claim', claimId],
    queryFn: () => claimService.getClaim(claimId!),
    enabled: !!claimId,
    placeholderData: MOCK_CLAIM as never,
  });

  const uploadMutation = useMutation({
    mutationFn: ({ docType, file }: { docType: string; file: File }) =>
      claimService.uploadClaimDocument(claimId!, docType, file),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['claim', claimId] }),
  });

  async function handleFileUpload(docType: string, file: File) {
    setUploadingDoc(docType);
    try { await uploadMutation.mutateAsync({ docType, file }); } finally { setUploadingDoc(null); }
  }

  if (isLoading || !claim) {
    return <div className="p-8 space-y-4"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;
  }

  const stageIdx = CLAIM_STAGES.findIndex((s) => s.id === claim.status);

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link to="/claims" className="hover:text-foreground flex items-center gap-1.5"><ArrowLeft className="h-3.5 w-3.5" />Claims</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-foreground font-medium">{claim.claim_number}</span>
      </div>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">{claim.title}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{claim.description}</p>
          <div className="mt-2 flex items-center gap-2">
            {(() => { const sc = STATUS_CONFIG[claim.status] ?? STATUS_CONFIG.draft; return <Badge variant={sc.variant}>{sc.label}</Badge>; })()}
            <span className="text-xs text-muted-foreground">Reported {formatRelativeDate(claim.reported_date)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/claims/${claim.id}/accident`}><Flag className="h-3.5 w-3.5" />View Report</Link>
          </Button>
          <Button size="sm" onClick={() => fileRef.current?.click()}><Upload className="h-3.5 w-3.5" />Upload Docs</Button>
        </div>
      </motion.div>

      {/* Stage tracker */}
      <Card>
        <CardHeader><CardTitle>Claim Progress</CardTitle></CardHeader>
        <CardContent>
          <div className="relative">
            <div className="absolute left-0 right-0 top-5 h-px bg-border" aria-hidden />
            <div className="relative flex justify-between">
              {CLAIM_STAGES.map(({ id, label, icon: Icon }, i) => {
                const done = i <= stageIdx;
                const active = i === stageIdx;
                return (
                  <div key={id} className="flex flex-col items-center gap-2 flex-1">
                    <div className={cn('relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all', done ? 'bg-brand-500 border-brand-500 text-white' : 'bg-background border-border text-muted-foreground', active && 'ring-4 ring-brand-500/20')}>
                      {i < stageIdx ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                    </div>
                    <p className={cn('hidden text-center text-[10px] md:block leading-tight max-w-[80px]', done ? 'text-brand-500 font-medium' : 'text-muted-foreground')}>{label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Documents */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Required Documents</CardTitle>
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload('general', file);
                      e.target.value = '';
                    }}
                  />
                  <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} isLoading={!!uploadingDoc}>
                    <Upload className="h-3.5 w-3.5" />Upload
                  </Button>
                </>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {claim.required_documents.map((doc) => (
                  <div key={doc.id} className="flex items-center gap-4 rounded-xl border border-border/40 p-3">
                    <div className={cn('flex h-9 w-9 items-center justify-center rounded-lg', doc.status === 'uploaded' ? 'bg-emerald-500/10' : doc.status === 'verified' ? 'bg-brand-500/10' : 'bg-amber-500/10')}>
                      <FileText className={cn('h-4.5 w-4.5', doc.status === 'uploaded' ? 'text-emerald-500' : 'text-amber-500')} />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">{doc.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{doc.type}{doc.required ? ' · Required' : ' · Optional'}</p>
                    </div>
                    <Badge variant={doc.status === 'uploaded' || doc.status === 'verified' ? 'success' : doc.status === 'rejected' ? 'destructive' : 'warning'} className="text-[10px]">
                      {doc.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card>
            <CardHeader><CardTitle>Claim Timeline</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-0">
                {claim.timeline.map((event, i) => (
                  <div key={event.id} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500 text-white shadow-sm">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                      {i < claim.timeline.length - 1 && <div className="my-1 w-px flex-1 bg-border/60 min-h-[20px]" />}
                    </div>
                    <div className="pb-4 flex-1">
                      <p className="text-sm font-semibold text-foreground">{event.title}</p>
                      <p className="text-xs text-muted-foreground">{event.description}</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-0.5">{formatRelativeDate(event.timestamp)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right */}
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader><CardTitle>Claim Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { label: 'Claim Amount', value: `₹${claim.claim_amount.toLocaleString('en-IN')}` },
                  { label: 'Incident Date', value: new Date(claim.incident_date).toLocaleDateString('en-IN') },
                  { label: 'Location', value: claim.incident_location },
                  { label: 'Est. Completion', value: claim.estimated_completion ? formatRelativeDate(claim.estimated_completion) : '—' },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between gap-4">
                    <span className="text-xs text-muted-foreground">{label}</span>
                    <span className="text-sm font-medium text-foreground text-right">{value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Risk Score */}
          <Card className={cn('border-l-4', claim.risk_score > 70 ? 'border-l-rose-500' : claim.risk_score > 40 ? 'border-l-amber-500' : 'border-l-emerald-500')}>
            <CardHeader><CardTitle>Risk Assessment</CardTitle></CardHeader>
            <CardContent>
              <div className="text-center mb-4">
                <p className={cn('text-5xl font-black', claim.risk_score > 70 ? 'text-rose-500' : claim.risk_score > 40 ? 'text-amber-500' : 'text-emerald-500')}>{claim.risk_score}</p>
                <p className="text-xs text-muted-foreground">/ 100 risk score</p>
              </div>
              <Progress value={claim.risk_score} indicatorClassName={claim.risk_score > 70 ? 'from-rose-500 to-red-600' : claim.risk_score > 40 ? 'from-amber-500 to-orange-500' : 'from-emerald-500 to-teal-600'} />
              <p className="mt-3 text-xs text-muted-foreground text-center">
                {claim.risk_score > 70 ? 'High risk — ensure all documents are complete' : claim.risk_score > 40 ? 'Medium risk — additional review may be required' : 'Low risk — likely to be approved'}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
