import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, CheckCircle2, Sparkles, ArrowRight, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { useLanguage } from '@/contexts/LanguageContext';
import { uploadService } from '@/services/upload.service';
import type { PolicyMetadata } from '@/services/upload.service';
import { cn } from '@/utils/cn';

type Stage = 'drop' | 'uploading' | 'analyzing' | 'done' | 'error';

const POLICY_TYPE_LABELS: Record<string, string> = {
  health: '🏥 Health Insurance',
  auto: '🚗 Auto / Vehicle Insurance',
  home: '🏠 Home Insurance',
  life: '💙 Life Insurance',
  commercial: '🏢 Commercial Insurance',
  liability: '⚖️ Liability Insurance',
  travel: '✈️ Travel Insurance',
  other: '📋 Other',
};

export default function UploadPage() {
  const { t, isTamil } = useLanguage();
  const u = t.upload;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [stage, setStage]               = useState<Stage>('drop');
  const [file, setFile]                 = useState<File | null>(null);
  const [uploadPct, setUploadPct]       = useState(0);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [errorMsg, setErrorMsg]         = useState('');
  const [metadata, setMetadata]         = useState<PolicyMetadata | null>(null);

  const ANALYSIS_STEPS = isTamil ? [
    { label: 'ஆவண உரையை பிரித்தெடுக்கிறது…',       pct: 20 },
    { label: 'பிரித்தெடுக்கும் முகவர் இயங்குகிறது…', pct: 40 },
    { label: 'சட்ட பகுப்பாய்வு முகவர் இயங்குகிறது…', pct: 58 },
    { label: 'விலக்குகளை கண்டறிகிறது…',              pct: 72 },
    { label: 'ஆபத்து மதிப்பீடு முகவர்…',             pct: 85 },
    { label: 'ஒருங்கிணைக்கிறது…',                    pct: 95 },
    { label: 'பகுப்பாய்வு முடிந்தது!',                pct: 100 },
  ] : [
    { label: 'Extracting document text…',     pct: 20 },
    { label: 'Running Extraction Agent…',     pct: 40 },
    { label: 'Legal Analysis Agent working…', pct: 58 },
    { label: 'Identifying exclusions…',       pct: 72 },
    { label: 'Risk Assessment Agent…',        pct: 85 },
    { label: 'Orchestrator synthesizing…',    pct: 95 },
    { label: 'Analysis complete!',            pct: 100 },
  ];

  const AGENT_LABELS = isTamil
    ? ['பிரித்தெடுத்தல்', 'சட்ட பகுப்பாய்வு', 'விலக்குகள்', 'ஆபத்து மதிப்பீடு']
    : ['Extraction', 'Legal Analysis', 'Exclusions', 'Risk Assessment'];

  const DONE_ITEMS = isTamil
    ? ['பாலிசி வெற்றிகரமாக பதிவேற்றப்பட்டது', 'AI பகுப்பாய்வு முடிந்தது', 'AI அரட்டை தயார்', 'கோரல் தாக்கல் செய்யலாம்']
    : ['Policy uploaded successfully', 'AI analysis complete', 'AI chat ready', 'Claims can now be filed'];

  async function startUpload(uploadFile: File) {
    setErrorMsg('');
    try {
      // ── Phase 1: Upload ──────────────────────────────────────────────────
      setStage('uploading');
      setUploadPct(0);

      const result = await uploadService.uploadPDF(uploadFile, (pct) => setUploadPct(pct));

      if (result.metadata) setMetadata(result.metadata);

      // Invalidate policies cache so dashboard/policies page shows the new policy
      queryClient.invalidateQueries({ queryKey: ['policies'] });

      // ── Phase 2: Animate analysis steps ─────────────────────────────────
      setStage('analyzing');
      for (let i = 0; i < ANALYSIS_STEPS.length; i++) {
        setAnalysisStep(i);
        await new Promise(r => setTimeout(r, 600 + Math.random() * 300));
      }

      setStage('done');

    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { detail?: string } } };
      const status   = axiosErr?.response?.status;
      const detail   = axiosErr?.response?.data?.detail ?? '';

      let msg: string;
      if (!navigator.onLine || !status) {
        msg = isTamil
          ? 'பின்னணி சேவையகம் இயங்கவில்லை. FastAPI சேவையகத்தை தொடங்கவும்: uvicorn app.main:app --reload'
          : 'Backend server is not running. Start it with: uvicorn app.main:app --reload';
      } else if (status === 401) {
        msg = isTamil ? 'அமர்வு காலாவதியானது. மீண்டும் உள்நுழையவும்.' : 'Session expired. Please sign in again.';
      } else if (status === 503) {
        msg = isTamil
          ? 'AI அமைப்பு தயாராக இல்லை. சேவையக பதிவுகளை சரிபார்க்கவும்.'
          : 'AI system not ready. Check server logs.';
      } else if (status === 400) {
        msg = detail || (isTamil ? 'தவறான கோப்பு. PDF மட்டுமே ஏற்றுக்கொள்ளப்படும்.' : 'Invalid file. Only PDF files are accepted.');
      } else if (status === 422) {
        msg = detail || (isTamil ? 'PDF செயலாக்கம் தோல்வியடைந்தது. கோப்பு சேதமடைந்திருக்கலாம்.' : 'PDF processing failed. The file may be corrupted.');
      } else {
        msg = detail || (isTamil ? 'பதிவேற்றம் தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.' : 'Upload failed. Please try again.');
      }

      setErrorMsg(msg);
      setStage('error');
    }
  }

  const onDrop = useCallback((accepted: File[]) => {
    if (accepted[0]) {
      setFile(accepted[0]);
      startUpload(accepted[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    maxSize: 20 * 1024 * 1024,
  });

  return (
    <div className="flex flex-col items-center justify-center gap-8 p-6 md:p-8 min-h-[70vh]">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="text-center">
        <h1 className="text-3xl font-bold text-foreground">{u.title}</h1>
        <p className="mt-2 text-muted-foreground">{u.subtitle}</p>
      </motion.div>

      <AnimatePresence mode="wait">

        {/* ── Drop zone ── */}
        {stage === 'drop' && (
          <motion.div key="drop" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} className="w-full max-w-xl">
            <div {...getRootProps()} className={cn('cursor-pointer rounded-3xl border-2 border-dashed p-16 text-center transition-all', isDragActive ? 'border-brand-500 bg-brand-500/5' : 'border-border hover:border-brand-500/60 hover:bg-accent/40')}>
              <input {...getInputProps()} />
              <motion.div animate={isDragActive ? { scale: 1.1 } : { scale: 1 }} className="flex flex-col items-center gap-4">
                <div className={cn('flex h-20 w-20 items-center justify-center rounded-3xl', isDragActive ? 'bg-brand-500/20' : 'bg-muted')}>
                  <Upload className={cn('h-10 w-10', isDragActive ? 'text-brand-500' : 'text-muted-foreground')} />
                </div>
                <div>
                  <p className="text-lg font-semibold text-foreground">{isDragActive ? u.dropActive : u.dropTitle}</p>
                  <p className="text-sm text-muted-foreground mt-1">{u.dropOr}</p>
                </div>
              </motion.div>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
              {[u.trustEncrypted, u.trustSOC, u.trustNoRetain, u.trustFast].map(item => (
                <span key={item} className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5">{item}</span>
              ))}
            </div>
          </motion.div>
        )}

        {/* ── Uploading ── */}
        {stage === 'uploading' && (
          <motion.div key="uploading" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md text-center space-y-6">
            <div className="flex justify-center">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-2xl shadow-brand-500/30">
                <Upload className="h-10 w-10 text-white" />
              </motion.div>
            </div>
            <div>
              <p className="text-xl font-bold text-foreground">{u.uploadingTitle}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {file?.name && <span className="font-medium">{file.name}</span>}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {isTamil ? 'ஆவணம் பாதுகாப்பாக அனுப்பப்படுகிறது' : 'Securely transferring your document'}
              </p>
            </div>
            <Progress value={uploadPct} size="lg" />
            <p className="text-sm font-medium text-brand-500">{uploadPct}%</p>
          </motion.div>
        )}

        {/* ── Analyzing ── */}
        {stage === 'analyzing' && (
          <motion.div key="analyzing" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md text-center space-y-6">
            <div className="flex justify-center">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-2xl shadow-brand-500/30">
                <Sparkles className="h-10 w-10 text-white" />
              </motion.div>
            </div>
            <div>
              <p className="text-xl font-bold text-foreground">{u.analyzingTitle}</p>
              <p className="text-sm text-muted-foreground mt-1">{ANALYSIS_STEPS[analysisStep]?.label}</p>
            </div>
            <Progress value={ANALYSIS_STEPS[analysisStep]?.pct ?? 0} size="lg" />
            <div className="grid grid-cols-2 gap-2">
              {AGENT_LABELS.map((label, i) => (
                <div key={label} className={cn('rounded-xl border px-3 py-2 text-xs font-medium text-center transition-all',
                  analysisStep >= i * 1.5
                    ? 'border-brand-500/40 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                    : 'border-border text-muted-foreground')}>
                  {label}
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ── Done ── */}
        {stage === 'done' && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md text-center space-y-6">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, delay: 0.1 }} className="flex justify-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500/10">
                <CheckCircle2 className="h-14 w-14 text-emerald-500" />
              </div>
            </motion.div>
            <div>
              <p className="text-2xl font-bold text-foreground">{u.doneTitle}</p>
              <p className="text-sm text-muted-foreground mt-2">{u.doneSub}</p>
            </div>

            {/* AI-extracted metadata card — always shown, agent fills everything */}
            <div className="rounded-2xl border border-brand-500/20 bg-brand-500/5 p-4 text-left space-y-3">
              <p className="text-xs font-semibold text-brand-500 uppercase tracking-wide flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" />
                {isTamil ? 'AI முகவர் தானாக நிரப்பியது' : 'Auto-filled by AI Agent'}
              </p>
              {metadata ? (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{isTamil ? 'பாலிசி பெயர்' : 'Policy Name'}</span>
                    <span className="font-medium text-foreground">{metadata.policy_name ?? (isTamil ? 'கண்டறியப்படவில்லை' : 'Not detected')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{isTamil ? 'காப்பீட்டு நிறுவனம்' : 'Insurer'}</span>
                    <span className="font-medium text-foreground">{metadata.insurer ?? (isTamil ? 'கண்டறியப்படவில்லை' : 'Not detected')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{isTamil ? 'பாலிசி வகை' : 'Policy Type'}</span>
                    <span className="font-medium text-foreground">{metadata.policy_type ? (POLICY_TYPE_LABELS[metadata.policy_type] ?? metadata.policy_type) : (isTamil ? 'கண்டறியப்படவில்லை' : 'Not detected')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{isTamil ? 'பாலிசி எண்' : 'Policy Number'}</span>
                    <span className="font-medium text-foreground">{metadata.policy_number ?? (isTamil ? 'விருப்பம்' : 'Optional')}</span>
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  {isTamil ? 'விவரங்கள் பணியிட பக்கத்தில் கிடைக்கும்' : 'Details available in the workspace'}
                </p>
              )}
            </div>

            <div className="grid gap-3 text-sm">
              {DONE_ITEMS.map(item => (
                <div key={item} className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span className="text-foreground">{item}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3">
              <Button className="w-full h-12" onClick={() => navigate('/chat')}>
                {isTamil ? 'AI உடன் பேசுங்கள்' : 'Chat with AI about this policy'} <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" className="w-full" onClick={() => navigate('/policies')}>
                {u.openWorkspace}
              </Button>
            </div>
          </motion.div>
        )}

        {/* ── Error ── */}
        {stage === 'error' && (
          <motion.div key="error" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md text-center space-y-6">
            <div className="flex justify-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-destructive/10">
                <AlertTriangle className="h-14 w-14 text-destructive" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">
                {isTamil ? 'பதிவேற்றம் தோல்வியடைந்தது' : 'Upload Failed'}
              </p>
              <p className="text-sm text-muted-foreground mt-2 bg-destructive/5 border border-destructive/20 rounded-xl p-3">
                {errorMsg}
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Button className="w-full h-12" onClick={() => { setFile(null); setStage('drop'); setErrorMsg(''); }}>
                {isTamil ? 'மீண்டும் முயற்சிக்கவும்' : 'Try Again'}
              </Button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}
