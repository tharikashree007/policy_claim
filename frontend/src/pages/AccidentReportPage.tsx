import { useState, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Upload, FileText, AlertTriangle, Shield, CheckCircle2, ChevronRight, Camera, MapPin, Clock, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { cn } from '@/utils/cn';
import { claimService } from '@/services/claim.service';
import { useLanguage } from '@/contexts/LanguageContext';

const STEPS = [
  { id: 'incident',   label: 'Incident',   icon: FileText,      title: 'What happened?',       desc: 'Describe the accident or incident' },
  { id: 'datetime',   label: 'Date & Time', icon: Clock,         title: 'When did it happen?',  desc: 'Provide the exact date and time' },
  { id: 'location',   label: 'Location',   icon: MapPin,        title: 'Where did it happen?', desc: 'Incident location details' },
  { id: 'photos',     label: 'Photos',     icon: Camera,        title: 'Accident Photos',       desc: 'Upload photos of the incident' },
  { id: 'fir',        label: 'FIR',        icon: FileText,      title: 'FIR Document',         desc: 'Upload First Information Report' },
  { id: 'license',    label: 'License',    icon: Upload,        title: 'Driving License',      desc: 'Upload valid driving license' },
  { id: 'rc',         label: 'RC Book',    icon: Upload,        title: 'RC Book',              desc: 'Upload vehicle registration certificate' },
  { id: 'insurance',  label: 'Insurance',  icon: Shield,        title: 'Insurance Copy',       desc: 'Upload current insurance document' },
  { id: 'review',     label: 'Review',     icon: CheckCircle2,  title: 'Review Submission',    desc: 'Review all information before submitting' },
  { id: 'result',     label: 'Result',     icon: AlertTriangle, title: 'AI Analysis',          desc: 'View your claim analysis' },
];

interface UploadBoxProps { label: string; hint?: string; required?: boolean; uploaded?: boolean; onUpload?: (file: File) => void; }
function UploadBox({ label, hint, required, uploaded, onUpload }: UploadBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && onUpload) onUpload(file);
          // reset so the same file can be re-selected
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={cn('w-full rounded-2xl border-2 border-dashed p-8 text-center transition-all', uploaded ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-border hover:border-brand-500/50 hover:bg-brand-500/5')}
      >
        {uploaded ? (
          <div className="flex flex-col items-center gap-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-500" />
            <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Uploaded successfully</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">{label}</p>
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            {required && <Badge variant="warning" className="text-[10px]">Required</Badge>}
          </div>
        )}
      </button>
    </div>
  );
}

export default function AccidentReportPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { language } = useLanguage();
  const policyId = searchParams.get('policy') ?? undefined;
  const [step, setStep] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [createdClaimId, setCreatedClaimId] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploads, setUploads] = useState<Record<string, File>>({});
  const [uploadedNames, setUploadedNames] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    description: '', date: '', time: '', location: '', address: '',
  });

  const isResultStep = STEPS[step].id === 'result';
  const progress = ((step + 1) / STEPS.length) * 100;

  function handleUpload(key: string, file: File) {
    setUploads((p) => ({ ...p, [key]: file }));
    setUploadedNames((p) => ({ ...p, [key]: file.name }));
  }

  async function handleNext() {
    setError(null);
    if (STEPS[step].id === 'review') {
      setIsAnalyzing(true);
      try {
        // 1. Create the claim
        const claim = await claimService.createClaim(policyId ?? '', {
          title: formData.description.slice(0, 60) || 'Accident Claim',
          description: formData.description,
          incident_date: formData.date,
          incident_location: formData.location,
          claim_amount: undefined,
        });
        setCreatedClaimId(claim.id);

        // 2. Upload documents
        const docMap: Record<string, string> = { fir: 'legal', license: 'id', rc: 'id', insurance: 'policy' };
        for (const [key, file] of Object.entries(uploads)) {
          const docType = docMap[key] ?? key;
          try { await claimService.uploadClaimDocument(claim.id, docType, file); } catch { /* non-fatal */ }
        }

        // 3. AI analysis
        const analysis = await claimService.analyzeAccident(claim.id, {
          what_happened: formData.description,
          when: `${formData.date} ${formData.time}`,
          where: `${formData.location}${formData.address ? ', ' + formData.address : ''}`,
          language,
        } as never);

        setAnalysisResult({
          coverage: (analysis as Record<string, string>).coverage_analysis ?? '',
          guidance: Array.isArray((analysis as Record<string, unknown>).claim_guidance)
            ? ((analysis as Record<string, unknown>).claim_guidance as string[]).join('\n')
            : '',
        });
      } catch (err) {
        setError('Submission failed. Please check your connection and try again.');
        setIsAnalyzing(false);
        return;
      }
      setIsAnalyzing(false);
    }
    if (step < STEPS.length - 1) setStep((s) => s + 1);
  }

  const currentStep = STEPS[step];

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon-sm" asChild>
          <Link to="/claims"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h1 className="text-xl font-bold text-foreground">Report Accident</h1>
          <p className="text-sm text-muted-foreground">Step {step + 1} of {STEPS.length} — {currentStep.desc}</p>
        </div>
      </div>

      {/* Progress */}
      <Progress value={progress} size="sm" />

      {/* Step indicators */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          return (
            <button key={s.id} onClick={() => i < step && setStep(i)}
              className={cn('flex flex-col items-center gap-1 min-w-[52px] cursor-default', i < step && 'cursor-pointer')}>
              <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl transition-all', i < step ? 'bg-brand-500 text-white' : i === step ? 'bg-brand-500/20 text-brand-600 ring-2 ring-brand-500/40' : 'bg-muted text-muted-foreground')}>
                {i < step ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </div>
              <span className={cn('text-[9px] text-center leading-tight', i === step ? 'text-brand-500 font-medium' : 'text-muted-foreground')}>{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Step content */}
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10">
                  {(() => { const Icon = currentStep.icon; return <Icon className="h-5 w-5 text-brand-500" />; })()}
                </div>
                <div>
                  <CardTitle>{currentStep.title}</CardTitle>
                  <p className="text-sm text-muted-foreground mt-0.5">{currentStep.desc}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {currentStep.id === 'incident' && (
                <Textarea label="Describe what happened" placeholder="e.g. I was driving on OMR road when a vehicle from the opposite lane crossed the divider and hit my car on the front left side..." value={formData.description} onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))} className="min-h-[160px]" />
              )}
              {currentStep.id === 'datetime' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Date of incident" type="date" value={formData.date} onChange={(e) => setFormData((p) => ({ ...p, date: e.target.value }))} />
                  <Input label="Time of incident" type="time" value={formData.time} onChange={(e) => setFormData((p) => ({ ...p, time: e.target.value }))} />
                </div>
              )}
              {currentStep.id === 'location' && (
                <div className="flex flex-col gap-4">
                  <Input label="City / Area" placeholder="e.g. OMR Road, Chennai" value={formData.location} onChange={(e) => setFormData((p) => ({ ...p, location: e.target.value }))} leftIcon={<MapPin className="h-4 w-4" />} />
                  <Textarea label="Full address (optional)" placeholder="Landmark, street, pincode..." value={formData.address} onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))} className="min-h-[80px]" />
                </div>
              )}
              {currentStep.id === 'photos' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {['Front damage', 'Side damage', 'Rear view', 'Wide angle'].map((label) => (
                    <UploadBox key={label} label={label} hint="JPG, PNG up to 10MB" uploaded={!!uploadedNames[label]} onUpload={(f) => handleUpload(label, f)} />
                  ))}
                </div>
              )}
              {currentStep.id === 'fir' && (
                <UploadBox label="Upload FIR Document" hint="PDF or image of the First Information Report" required uploaded={!!uploadedNames.fir} onUpload={(f) => handleUpload('fir', f)} />
              )}
              {currentStep.id === 'license' && (
                <UploadBox label="Upload Driving License" hint="Front and back scan, PDF or JPG" required uploaded={!!uploadedNames.license} onUpload={(f) => handleUpload('license', f)} />
              )}
              {currentStep.id === 'rc' && (
                <UploadBox label="Upload RC Book" hint="Vehicle Registration Certificate" required uploaded={!!uploadedNames.rc} onUpload={(f) => handleUpload('rc', f)} />
              )}
              {currentStep.id === 'insurance' && (
                <UploadBox label="Upload Insurance Copy" hint="Current insurance policy document" required uploaded={!!uploadedNames.insurance} onUpload={(f) => handleUpload('insurance', f)} />
              )}
              {currentStep.id === 'review' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border/60 bg-muted/30 p-4 space-y-3">
                    <h4 className="text-sm font-semibold text-foreground">Incident Details</h4>
                    <div className="grid gap-2 sm:grid-cols-2 text-sm">
                      <div><span className="text-muted-foreground">Description:</span> <span className="text-foreground">{formData.description || '—'}</span></div>
                      <div><span className="text-muted-foreground">Date:</span> <span className="text-foreground">{formData.date || '—'}</span></div>
                      <div><span className="text-muted-foreground">Time:</span> <span className="text-foreground">{formData.time || '—'}</span></div>
                      <div><span className="text-muted-foreground">Location:</span> <span className="text-foreground">{formData.location || '—'}</span></div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                    <h4 className="text-sm font-semibold text-foreground mb-3">Documents Uploaded</h4>
                    {['fir', 'license', 'rc', 'insurance'].map((key) => (
                      <div key={key} className="flex items-center gap-2 py-1.5">
                        {uploadedNames[key] ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <AlertTriangle className="h-4 w-4 text-amber-500" />}
                        <span className="text-sm capitalize text-foreground">{key} document</span>
                        <span className={cn('ml-auto text-xs', uploadedNames[key] ? 'text-emerald-500' : 'text-amber-500')}>{uploadedNames[key] ? 'Uploaded' : 'Missing'}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-start gap-2 rounded-xl border border-brand-500/20 bg-brand-500/5 p-3 text-xs text-muted-foreground">
                    <Info className="h-4 w-4 text-brand-500 shrink-0 mt-0.5" />
                    AI agents will analyze your submission for coverage, eligibility, and risk assessment.
                  </div>
                </div>
              )}
              {currentStep.id === 'result' && (
                <div className="space-y-4">
                  {error && (
                    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                      {error}
                    </div>
                  )}
                  {analysisResult && (
                    <>
                      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl border-l-4 border-l-brand-500 bg-brand-500/5 p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Shield className="h-4 w-4 text-brand-500" />
                          <p className="text-sm font-semibold text-foreground">AI Analysis</p>
                        </div>
                        <p className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">{analysisResult.coverage}</p>
                      </motion.div>
                      {analysisResult.guidance && (
                        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                          className="rounded-xl border-l-4 border-l-cyan-500 bg-cyan-500/5 p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Info className="h-4 w-4 text-cyan-500" />
                            <p className="text-sm font-semibold text-foreground">Claim Guidance</p>
                          </div>
                          <p className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">{analysisResult.guidance}</p>
                        </motion.div>
                      )}
                    </>
                  )}
                  <Button className="w-full" onClick={() => createdClaimId ? navigate(`/claims/${createdClaimId}`) : navigate('/claims')}>
                    <CheckCircle2 className="h-4 w-4" /> View Your Claim
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>

      {/* Navigation */}
      {!isResultStep && (
        <div className="flex items-center justify-between">
          <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button onClick={handleNext} isLoading={isAnalyzing}>
            {STEPS[step].id === 'review' ? (isAnalyzing ? 'Analyzing…' : 'Submit & Analyze') : 'Continue'}
            {!isAnalyzing && <ArrowRight className="h-4 w-4" />}
          </Button>
        </div>
      )}
    </div>
  );
}
