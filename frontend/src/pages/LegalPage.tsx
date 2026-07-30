import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Scale, Upload, AlertTriangle, CheckCircle2, FileText, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';
import { formatRelativeDate } from '@/utils/format';

const MOCK_NOTICES = [{
  id: 'l1', title: 'Arbitration Notice – Claim CL-042', notice_type: 'arbitration',
  received_date: '2024-10-28', deadline: '2024-11-28', status: 'action_required',
  analysis: {
    summary: 'HDFC ERGO has initiated arbitration proceedings under Section 11 of the Arbitration Act for unresolved claim CL-2024-042 amounting to ₹45,000.',
    important_dates: [{ label: 'Notice Received', date: '2024-10-28' }, { label: 'Response Deadline', date: '2024-11-28' }],
    deadlines: [{ label: 'File Response', date: '2024-11-28', urgency: 'red' }, { label: 'Submit Documents', date: '2024-11-15', urgency: 'red' }],
    required_actions: ['Engage a legal representative familiar with insurance arbitration', 'Gather all claim documentation', 'File formal response by Nov 28, 2024'],
    legal_references: ['Section 11 – Arbitration & Conciliation Act, 1996', 'IRDAI Circular 2020/04', 'Policy Clause 12.3 – Dispute Mechanism'],
    disclaimer: 'This AI analysis is informational only. Please consult a licensed legal professional before taking any action.',
  },
}];

const MOCK_REJECTIONS = [{
  id: 'r1', title: 'Rejection Letter – Claim CL-2024-018', received_date: '2024-08-15', status: 'reviewed',
  analysis: {
    summary: 'Star Health rejected claim CL-2024-018 citing pre-existing condition under Clause 4.3.',
    rejection_reasons: ['Pre-existing condition not disclosed at policy inception', 'Treatment within 24-month waiting period for Clause 4.3'],
    referenced_clauses: [{ clause_number: '4.3', title: 'Pre-existing Diseases', description: 'Any condition existing 48 months before policy inception. Waiting period: 24 months.' }],
    missing_documents: ['Attending physician statement', 'Pre-treatment medical history (last 5 years)'],
    risk_analysis: 'Risk of appeal failure is Medium (55%). The primary rejection reason has documentary support but the timing of diagnosis is contestable.',
    appeal_suggestions: ['Obtain affidavit from treating physician confirming acute onset', 'Submit lab reports showing first diagnosis was after policy inception', 'Cite IRDAI guidelines on disclosure requirements'],
  },
}];

const urgencyTextColors: Record<string, string> = { red: 'text-rose-500', yellow: 'text-amber-500', green: 'text-emerald-500' };

function NoticeCard({ notice }: { notice: typeof MOCK_NOTICES[0] }) {
  const { t } = useLanguage();
  const l = t.legal;
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border-l-4 border-l-rose-500">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-base">{notice.title}</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5 capitalize">
                {notice.notice_type.replace(/_/g, ' ')} · {l.received} {formatRelativeDate(notice.received_date)}
              </p>
            </div>
            <Badge variant={notice.status === 'action_required' ? 'destructive' : 'secondary'} className="shrink-0 text-[10px]">
              {notice.status.replace(/_/g, ' ')}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {notice.deadline && (
            <div className="mb-4 flex items-center gap-2 rounded-xl bg-rose-500/10 px-3 py-2.5 text-sm text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {l.deadline}: <strong>{new Date(notice.deadline).toLocaleDateString('en-IN')}</strong>
            </div>
          )}
          {expanded && notice.analysis && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
              <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                <p className="text-xs font-semibold text-foreground mb-1.5 flex items-center gap-1.5"><Info className="h-3.5 w-3.5 text-brand-500" />{l.summary}</p>
                <p className="text-sm text-muted-foreground">{notice.analysis.summary}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-foreground mb-2">{l.importantDates}</p>
                  {notice.analysis.important_dates.map(d => (
                    <div key={d.label} className="flex justify-between text-xs py-1.5 border-b border-border/40 last:border-0">
                      <span className="text-muted-foreground">{d.label}</span>
                      <span className="font-medium text-foreground">{new Date(d.date).toLocaleDateString('en-IN')}</span>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground mb-2">{l.deadlines}</p>
                  {notice.analysis.deadlines.map(d => (
                    <div key={d.label} className="flex justify-between items-center text-xs py-1.5 border-b border-border/40 last:border-0">
                      <span className="text-muted-foreground">{d.label}</span>
                      <span className={cn('font-semibold', urgencyTextColors[d.urgency])}>{new Date(d.date).toLocaleDateString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">{l.requiredActions}</p>
                <ul className="space-y-1.5">
                  {notice.analysis.required_actions.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/10 text-[10px] font-bold text-brand-500">{i+1}</span>
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">{l.legalReferences}</p>
                {notice.analysis.legal_references.map(ref => (
                  <div key={ref} className="flex items-center gap-2 text-xs text-muted-foreground py-1">
                    <Scale className="h-3.5 w-3.5 text-violet-500" />{ref}
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-600 dark:text-amber-400">
                ⚠️ {notice.analysis.disclaimer}
              </div>
            </motion.div>
          )}
          <Button variant={expanded ? 'outline' : 'default'} size="sm" className="mt-4" onClick={() => setExpanded(v => !v)}>
            {expanded ? l.hideAnalysis : l.showAnalysis}
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function RejectionCard({ rejection }: { rejection: typeof MOCK_REJECTIONS[0] }) {
  const { t } = useLanguage();
  const l = t.legal;
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border-l-4 border-l-amber-500">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">{rejection.title}</CardTitle>
            <Badge variant="warning" className="shrink-0 text-[10px]">{rejection.status}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">{l.received} {formatRelativeDate(rejection.received_date)}</p>
        </CardHeader>
        <CardContent>
          {expanded && rejection.analysis && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 mb-4">
              <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                <p className="text-xs font-semibold mb-1.5">{l.summary}</p>
                <p className="text-sm text-muted-foreground">{rejection.analysis.summary}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">{l.rejectionReasons}</p>
                {rejection.analysis.rejection_reasons.map((r, i) => (
                  <div key={i} className="flex items-start gap-2 py-1.5 text-sm">
                    <AlertTriangle className="h-4 w-4 text-rose-500 mt-0.5 shrink-0" />
                    <span className="text-foreground">{r}</span>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">{l.referencedClauses}</p>
                {rejection.analysis.referenced_clauses.map(c => (
                  <div key={c.clause_number} className="rounded-xl border-l-4 border-l-brand-500 bg-muted/30 p-3">
                    <span className="text-xs font-mono bg-brand-500/10 text-brand-600 px-2 py-0.5 rounded-md">{c.clause_number}</span>
                    <p className="text-sm font-semibold text-foreground mt-1">{c.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{c.description}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">{l.missingDocuments}</p>
                {rejection.analysis.missing_documents.map(d => (
                  <div key={d} className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400 py-1">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />{d}
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-violet-500/5 border border-violet-500/20 p-3">
                <p className="text-xs font-semibold text-foreground mb-1">{l.riskAnalysis}</p>
                <p className="text-sm text-muted-foreground">{rejection.analysis.risk_analysis}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">{l.appealSuggestions}</p>
                <ul className="space-y-1.5">
                  {rejection.analysis.appeal_suggestions.map((s, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />{s}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
          <Button variant={expanded ? 'outline' : 'default'} size="sm" onClick={() => setExpanded(v => !v)}>
            {expanded ? l.hideAnalysis : l.analyzeRejection}
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function LegalPage() {
  const { t, isTamil } = useLanguage();
  const l = t.legal;

  // Hidden file input refs for the two upload actions
  const noticeInputRef    = useRef<HTMLInputElement>(null);
  const rejectionInputRef = useRef<HTMLInputElement>(null);

  const [uploadedNotice,    setUploadedNotice]    = useState<string | null>(null);
  const [uploadedRejection, setUploadedRejection] = useState<string | null>(null);

  function handleNoticeUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setUploadedNotice(file.name);
    e.target.value = '';
  }

  function handleRejectionUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setUploadedRejection(file.name);
    e.target.value = '';
  }

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8">
      {/* Hidden file inputs */}
      <input
        ref={noticeInputRef}
        type="file"
        accept="application/pdf,image/*"
        className="hidden"
        onChange={handleNoticeUpload}
      />
      <input
        ref={rejectionInputRef}
        type="file"
        accept="application/pdf,image/*"
        className="hidden"
        onChange={handleRejectionUpload}
      />

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{l.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{l.subtitle}</p>
          {uploadedNotice && (
            <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" /> {isTamil ? 'பதிவேற்றப்பட்டது:' : 'Uploaded:'} {uploadedNotice}
            </p>
          )}
        </div>
        <Button onClick={() => noticeInputRef.current?.click()}>
          <Upload className="h-4 w-4" />{l.uploadNotice}
        </Button>
      </motion.div>

      <Tabs defaultValue="notices">
        <TabsList>
          <TabsTrigger value="notices"><Scale className="h-3.5 w-3.5" />{l.courtNotices}</TabsTrigger>
          <TabsTrigger value="rejections"><AlertTriangle className="h-3.5 w-3.5" />{l.claimRejections}</TabsTrigger>
        </TabsList>
        <TabsContent value="notices" className="mt-6 space-y-4">
          {MOCK_NOTICES.length === 0 ? (
            <EmptyState icon={<Scale className="h-8 w-8" />} title={l.noNotices} description={l.noNoticesHint}
              action={<Button onClick={() => noticeInputRef.current?.click()}><Upload className="h-4 w-4" />{l.uploadNotice}</Button>} />
          ) : MOCK_NOTICES.map(n => <NoticeCard key={n.id} notice={n} />)}
        </TabsContent>
        <TabsContent value="rejections" className="mt-6 space-y-4">
          {uploadedRejection && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" /> {isTamil ? 'பதிவேற்றப்பட்டது:' : 'Uploaded:'} {uploadedRejection}
            </p>
          )}
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => rejectionInputRef.current?.click()}>
              <Upload className="h-4 w-4" />{l.uploadRejection}
            </Button>
          </div>
          {MOCK_REJECTIONS.length === 0 ? (
            <EmptyState icon={<FileText className="h-8 w-8" />} title={l.noRejections} description={l.noRejectionsHint}
              action={<Button onClick={() => rejectionInputRef.current?.click()}><Upload className="h-4 w-4" />{l.uploadRejection}</Button>} />
          ) : MOCK_REJECTIONS.map(r => <RejectionCard key={r.id} rejection={r} />)}
        </TabsContent>
      </Tabs>
    </div>
  );
}
