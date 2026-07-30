import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, ArrowLeft, LayoutDashboard, MessageSquare, FileText,
  FolderOpen, Clock, Bell, Scale, AlertTriangle,
  ChevronRight, CheckCircle2, XCircle,
  Plus, Download, RefreshCw, Copy, Send, Paperclip,
  Sparkles, Upload, Flag, Loader2,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { policyService } from '@/services/policy.service';
import { chatService } from '@/services/chat.service';
import type { Policy, Claim, Reminder, TimelineEvent, LegalNotice } from '@/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { Progress } from '@/components/ui/Progress';
import { Skeleton } from '@/components/ui/Skeleton';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { VoiceRecorder } from '@/components/voice/VoiceRecorder';
import { VoicePlayer } from '@/components/voice/VoicePlayer';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useVoice } from '@/contexts/VoiceContext';
import { cn } from '@/utils/cn';
import { formatRelativeDate } from '@/utils/format';
import { api } from '@/services/axios';

// ── Helpers ───────────────────────────────────────────────────────────────────
const claimStatusVariants: Record<string, { variant: 'success'|'warning'|'destructive'|'secondary'|'default'; tKey: string }> = {
  draft:              { variant: 'secondary',   tKey: 'draft' },
  accident_reported:  { variant: 'warning',     tKey: 'accidentReported' },
  documents_uploaded: { variant: 'default',     tKey: 'docsUploaded' },
  survey_scheduled:   { variant: 'default',     tKey: 'surveyScheduled' },
  under_review:       { variant: 'default',     tKey: 'underReview' },
  approved:           { variant: 'success',     tKey: 'approved' },
  rejected:           { variant: 'destructive', tKey: 'rejected' },
  appeal_submitted:   { variant: 'warning',     tKey: 'appealSubmitted' },
  closed:             { variant: 'secondary',   tKey: 'closed' },
};

const urgencyColors: Record<string, string> = {
  green:  'border-l-emerald-500 bg-emerald-500/5',
  yellow: 'border-l-amber-500 bg-amber-500/5',
  red:    'border-l-rose-500 bg-rose-500/5',
};
const urgencyDotColors: Record<string, string> = {
  green: 'bg-emerald-500', yellow: 'bg-amber-500', red: 'bg-rose-500',
};

function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b/1024).toFixed(0)} KB`;
  return `${(b/1048576).toFixed(1)} MB`;
}
function formatCurrency(n: number) {
  if (n >= 100000) return `₹${(n/100000).toFixed(1)}L`;
  return `₹${n.toLocaleString('en-IN')}`;
}

// ── Overview Tab ─────────────────────────────────────────────────────────────
function OverviewTab({ policy, isAnalyzing, onAnalyze }: {
  policy: Policy; isAnalyzing: boolean; onAnalyze: () => void;
}) {
  const { t, isTamil } = useLanguage();
  const w = t.workspace;
  const daysLeft = policy.expiry_date
    ? Math.ceil((new Date(policy.expiry_date).getTime() - Date.now()) / 86400_000)
    : 0;
  const pct = Math.max(0, Math.min(100, (daysLeft / 365) * 100));
  const freqLabel: Record<string,string> = {
    annual: w.annual, monthly: w.monthly, quarterly: w.quarterly,
  };

  const policyDetails = [
    { label: w.insurer,      value: policy.insurer || '—' },
    { label: w.policyNo,     value: policy.policy_number || '—' },
    { label: w.type,         value: policy.policy_type ? policy.policy_type.charAt(0).toUpperCase()+policy.policy_type.slice(1) : '—' },
    { label: w.sumInsured,   value: policy.coverage_amount ? formatCurrency(policy.coverage_amount) : '—' },
    { label: w.premiumLabel, value: policy.premium_amount ? `${formatCurrency(policy.premium_amount)} / ${freqLabel[policy.premium_frequency??'annual']??policy.premium_frequency}` : '—' },
    { label: w.startDate,    value: policy.start_date ? new Date(policy.start_date).toLocaleDateString('en-IN') : '—' },
    { label: w.expiryDate,   value: policy.expiry_date ? new Date(policy.expiry_date).toLocaleDateString('en-IN') : '—' },
    ...(policy.nominee ? [{ label: w.nominee, value: policy.nominee }] : []),
  ];

  if (isAnalyzing) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-xl">
          <Sparkles className="h-8 w-8 text-white" />
        </motion.div>
        <p className="text-base font-semibold text-foreground">
          {isTamil ? 'AI உங்கள் பாலிசியை பகுப்பாய்வு செய்கிறது…' : 'AI is analyzing your policy…'}
        </p>
        <p className="text-sm text-muted-foreground">
          {isTamil ? 'நன்மைகள், விலக்குகள் மற்றும் முக்கிய பிரிவுகளை பிரித்தெடுக்கிறது' : 'Extracting benefits, exclusions, and key clauses'}
        </p>
      </div>
    );
  }

  const hasAnalysis = !!(policy.summary || (policy.key_benefits??[]).length || (policy.exclusions??[]).length);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="flex flex-col gap-6 lg:col-span-2">
        {!hasAnalysis && (
          <Card className="border-brand-500/20 bg-brand-500/5">
            <CardContent className="pt-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {isTamil ? 'AI பகுப்பாய்வு கிடைக்கவில்லை' : 'AI Analysis Not Yet Available'}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isTamil ? 'உங்கள் பாலிசியிலிருந்து தகவல்களை பிரித்தெடுக்க AI ஐ இயக்கவும்' : 'Run AI to extract details from your uploaded policy PDF'}
                </p>
              </div>
              <Button size="sm" onClick={onAnalyze}>
                <Sparkles className="h-3.5 w-3.5" />
                {isTamil ? 'AI பகுப்பாய்வு இயக்கு' : 'Run AI Analysis'}
              </Button>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader><CardTitle>{w.policySummary}</CardTitle></CardHeader>
          <CardContent>
            {policy.summary
              ? <p className="text-sm leading-relaxed text-muted-foreground">{policy.summary}</p>
              : <p className="text-sm text-muted-foreground italic">{isTamil ? 'AI பகுப்பாய்வை இயக்கிய பிறகு சுருக்கம் கிடைக்கும்.' : 'Summary will appear after running AI analysis.'}</p>
            }
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{w.keyBenefits}</CardTitle></CardHeader>
          <CardContent>
            {(policy.key_benefits??[]).length > 0 ? (
              <ul className="space-y-2">
                {(policy.key_benefits??[]).map((b,i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{b}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground italic">{isTamil ? 'AI பகுப்பாய்வுக்குப் பிறகு நன்மைகள் காட்டப்படும்.' : 'Benefits will appear after AI analysis.'}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{w.exclusions}</CardTitle></CardHeader>
          <CardContent>
            {(policy.exclusions??[]).length > 0 ? (
              <ul className="space-y-2">
                {(policy.exclusions??[]).map((ex,i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />{ex}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground italic">{isTamil ? 'AI பகுப்பாய்வுக்குப் பிறகு விலக்குகள் காட்டப்படும்.' : 'Exclusions will appear after AI analysis.'}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{w.importantClauses}</CardTitle></CardHeader>
          <CardContent>
            {(policy.important_clauses??[]).length > 0 ? (
              <div className="space-y-3">
                {(policy.important_clauses??[]).map((c) => (
                  <div key={c.clause_number} className={cn('rounded-xl border-l-4 bg-muted/30 p-4', c.is_important ? 'border-l-brand-500' : 'border-l-border')}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono bg-brand-500/10 text-brand-600 dark:text-brand-400 px-2 py-0.5 rounded-md">{c.clause_number}</span>
                      <p className="text-sm font-semibold text-foreground">{c.title}</p>
                      {c.is_important && <Badge variant="default" className="text-[10px] ml-auto">{w.important}</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{c.description}</p>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground italic">{isTamil ? 'AI பகுப்பாய்வுக்குப் பிறகு பிரிவுகள் காட்டப்படும்.' : 'Clauses will appear after AI analysis.'}</p>}
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader><CardTitle>{w.policyDetails}</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {policyDetails.map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between gap-4">
                  <span className="text-xs text-muted-foreground shrink-0">{label}</span>
                  <span className="text-sm font-medium text-foreground text-right">{value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        {policy.expiry_date && (
          <Card className={cn('border-l-4', daysLeft<=30?'border-l-rose-500':daysLeft<=90?'border-l-amber-500':'border-l-emerald-500')}>
            <CardHeader><CardTitle>{w.expiryCountdown}</CardTitle></CardHeader>
            <CardContent>
              <div className="text-center mb-4">
                <p className={cn('text-4xl font-black', daysLeft<=30?'text-rose-500':daysLeft<=90?'text-amber-500':'text-emerald-500')}>{daysLeft>0?daysLeft:0}</p>
                <p className="text-sm text-muted-foreground">{w.daysRemaining}</p>
              </div>
              <Progress value={pct} size="md" indicatorClassName={daysLeft<=30?'from-rose-500 to-red-600':daysLeft<=90?'from-amber-500 to-orange-500':'from-emerald-500 to-teal-600'} />
              <p className="mt-2 text-center text-xs text-muted-foreground">
                {isTamil?'காலாவதி':'Expires'} {new Date(policy.expiry_date).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}
              </p>
              {daysLeft<=60 && <Button size="sm" className="mt-4 w-full"><RefreshCw className="h-3.5 w-3.5"/>{w.renewPolicy}</Button>}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

// ── AI Chat Tab ───────────────────────────────────────────────────────────────
interface WMsg { id:string; role:'user'|'assistant'; content:string; created_at:string; error?:boolean; }

function ChatTab({ policy }: { policy: Policy }) {
  const { user } = useAuth();
  const { language, isTamil, t } = useLanguage();
  const { prefs } = useVoice();
  const ct = t.chat;
  const [sessionId, setSessionId] = useState<string|null>(null);
  const makeWelcome = useCallback((): WMsg => ({
    id:'welcome', role:'assistant',
    content: isTamil
      ? `வணக்கம்! நான் **${policy.name}** பற்றிய உங்கள் AI உதவியாளர். இந்த பாலிசி பற்றி எதையும் கேளுங்கள்.`
      : `Hello! I'm your AI assistant for **${policy.name}**. Ask me anything about coverage, exclusions, claims, or benefits.`,
    created_at: new Date().toISOString(),
  }), [isTamil, policy.name]);
  const [messages, setMessages] = useState<WMsg[]>([makeWelcome()]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string|null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(()=>{setMessages(p=>p[0]?.id==='welcome'?[makeWelcome(),...p.slice(1)]:p);},[makeWelcome]);
  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth'});},[messages,isLoading]);

  async function send(content: string) {
    if (!content.trim()||isLoading) return;
    setMessages(p=>[...p,{id:`u${Date.now()}`,role:'user',content:content.trim(),created_at:new Date().toISOString()}]);
    setInput(''); setIsLoading(true);
    try {
      let sid=sessionId;
      if (!sid){sid=await chatService.createSession();setSessionId(sid);}
      const queryWithLang = isTamil
        ? `[IMPORTANT: Reply entirely in Tamil (தமிழ்). Do not use English except for proper nouns, policy terms, and clause numbers.]\n\n${content.trim()}`
        : content.trim();
      const res=await chatService.sendMessage(queryWithLang,sid,language);
      const isRate=res.response.includes('daily AI usage limit')||res.response.includes('tokens per day');
      setMessages(p=>[...p,{id:`a${Date.now()}`,role:'assistant',
        content:isRate?(isTamil?'⏳ நாளின் AI வரம்பை எட்டிவிட்டீர்கள். சில நிமிடங்கள் காத்திருந்து மீண்டும் முயற்சிக்கவும்.':"⏳ Daily AI usage limit reached. Please wait a few minutes and try again."):res.response,
        created_at:new Date().toISOString(),error:isRate}]);
    } catch(err:unknown){
      const e=err as {code?:string;message?:string};
      const isTimeout=e?.code==='ECONNABORTED'||e?.message?.includes('timeout');
      setMessages(p=>[...p,{id:`err${Date.now()}`,role:'assistant',error:true,
        content:isTimeout?(isTamil?'⏳ AI பதில் அளிக்க அதிக நேரம் எடுத்தது. மீண்டும் முயற்சிக்கவும்.':"⏳ The AI took too long. Please try again.")
          :(isTamil?'⚠️ இணைப்பு தோல்வி. பின்னணி சேவையகம் இயங்குகிறதா என்று சரிபார்க்கவும்.':"⚠️ Connection failed. Please check the backend is running."),
        created_at:new Date().toISOString()}]);
    } finally{setIsLoading(false);}
  }

  return (
    <div className="flex h-[calc(100vh-260px)] min-h-[500px] flex-col rounded-2xl border border-border/60 bg-card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-border/50 bg-muted/30 px-5 py-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700"><Shield className="h-3.5 w-3.5 text-white"/></div>
        <div><p className="text-xs font-semibold text-foreground">{policy.name}</p><p className="text-[10px] text-muted-foreground">{ct.contextBar}</p></div>
        <div className="ml-auto flex items-center gap-2">
          {sessionId&&<Badge variant="success" className="text-[10px]">{ct.sessionActive}</Badge>}
          <Button variant="ghost" size="icon-sm" onClick={()=>{setMessages([makeWelcome()]);setSessionId(null);}} title={ct.clearChat}><RefreshCw className="h-3.5 w-3.5"/></Button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {messages.map((msg)=>(
          <motion.div key={msg.id} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} className={cn('flex gap-3',msg.role==='user'?'justify-end':'justify-start')}>
            {msg.role==='assistant'&&<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-sm mt-0.5"><Shield className="h-4 w-4 text-white"/></div>}
            <div className={cn('group relative max-w-[75%] flex flex-col gap-1',msg.role==='user'?'items-end':'items-start')}>
              <div className={cn('rounded-2xl px-4 py-3 text-sm leading-relaxed',msg.role==='user'?'rounded-br-sm bg-brand-500 text-white':'rounded-tl-sm border border-border/60 bg-background text-foreground')}>
                {msg.role==='assistant'
                  ?<ReactMarkdown remarkPlugins={[remarkGfm]} components={{p:({children})=><p className="mb-2 last:mb-0">{children}</p>,ul:({children})=><ul className="ml-4 mb-2 space-y-1 list-disc">{children}</ul>,ol:({children})=><ol className="ml-4 mb-2 space-y-1 list-decimal">{children}</ol>,strong:({children})=><strong className="font-semibold text-foreground">{children}</strong>,code:({children})=><code className="rounded bg-muted px-1 py-0.5 text-xs font-mono">{children}</code>}}>{msg.content}</ReactMarkdown>
                  :<p>{msg.content}</p>}
              </div>
              {msg.role==='assistant'&&<div className="flex items-center gap-1">
                <VoicePlayer messageId={msg.id} content={msg.content}/>
                <Button variant="ghost" size="icon-sm" onClick={()=>{navigator.clipboard.writeText(msg.content);setCopiedId(msg.id);setTimeout(()=>setCopiedId(null),2000);}} className="h-6 w-6">
                  {copiedId===msg.id?<CheckCircle2 className="h-3 w-3 text-emerald-500"/>:<Copy className="h-3 w-3"/>}
                </Button>
                <span className="text-[10px] text-muted-foreground">{formatRelativeDate(msg.created_at)}</span>
              </div>}
            </div>
            {msg.role==='user'&&<Avatar name={user?.full_name??'User'} size="sm" className="mt-0.5"/>}
          </motion.div>
        ))}
        {isLoading&&<div className="flex gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700"><Shield className="h-4 w-4 text-white"/></div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-border/60 bg-background px-4 py-3">
              {[0,1,2].map((i)=><motion.span key={i} className="h-2 w-2 rounded-full bg-brand-500/60" animate={{scale:[1,1.5,1],opacity:[0.5,1,0.5]}} transition={{duration:0.9,delay:i*0.2,repeat:Infinity}}/>)}
            </div>
            <p className="text-[10px] text-muted-foreground px-1">{isTamil?'AI பகுப்பாய்வு செய்கிறது… (60 வினாடிகள் வரை ஆகலாம்)':'AI is analyzing… (may take up to 60s)'}</p>
          </div>
        </div>}
        <div ref={bottomRef}/>
      </div>
      {messages.length<=1&&<div className="border-t border-border/50 px-5 py-3">
        <p className="mb-2.5 text-xs text-muted-foreground">{ct.suggestedTitle}</p>
        <div className="flex flex-wrap gap-2">
          {(t.chat.suggested as string[]).map((p)=><button key={p} onClick={()=>send(p)} className="rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-brand-500/50 hover:bg-brand-500/5 hover:text-brand-600">{p}</button>)}
        </div>
      </div>}
      <div className="border-t border-border/50 p-4">
        <div className="flex items-end gap-3 rounded-xl border border-input bg-background px-3 py-2.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30 transition-all">
          <button className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Attach file"><Paperclip className="h-4 w-4"/></button>
          <textarea value={input} onChange={(e)=>setInput(e.target.value)} onKeyDown={(e)=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send(input);}}}
            placeholder={isTamil?`${policy.name} பற்றி கேளுங்கள்…`:`Ask about ${policy.name}…`} rows={1} disabled={isLoading}
            className="flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none max-h-32" style={{height:'auto'}}
            onInput={(e)=>{const el=e.currentTarget;el.style.height='auto';el.style.height=`${Math.min(el.scrollHeight,128)}px`;}}/>
          <VoiceRecorder onTranscript={(text)=>setInput(text)} onFinalTranscript={(text)=>{setInput(text);if(prefs.autoSendOnSilence&&text.trim())send(text);}} disabled={isLoading}/>
          <Button size="icon-sm" onClick={()=>send(input)} disabled={!input.trim()||isLoading} className="rounded-lg h-8 w-8 shrink-0"><Send className="h-3.5 w-3.5"/></Button>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-muted-foreground">{ct.disclaimer}</p>
      </div>
    </div>
  );
}

// ── Claims Tab ─────────────────────────────────────────────────────────────
const claimStages = ['accident_reported','documents_uploaded','survey_scheduled','under_review','approved'];

function ClaimsTab({ policy }: { policy: Policy }) {
  const { t, isTamil } = useLanguage();
  const cl = t.claims;
  const w = t.workspace;
  const [expandedId, setExpandedId] = useState<string|null>(null);

  const { data: claims=[], isLoading } = useQuery<Claim[]>({
    queryKey: ['claims', policy.id],
    queryFn: async () => {
      const { data } = await api.get<Claim[]>(`/api/claims?policy_id=${policy.id}`);
      return data;
    },
    retry: false,
  });

  const stageLabels: Record<string,string> = {
    accident_reported: cl.accidentReported, documents_uploaded: cl.docsUploaded,
    survey_scheduled: cl.surveyScheduled, under_review: cl.underReview, approved: cl.approved,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground">{w.claims}</h3>
        <Button size="sm" asChild>
          <Link to={`/claims/new?policy=${policy.id}`}><Flag className="h-3.5 w-3.5"/>{cl.reportAccident}</Link>
        </Button>
      </div>
      {!isLoading && claims.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            {label:isTamil?'மொத்த கோரல்கள்':'Total',value:claims.length,color:'text-foreground'},
            {label:isTamil?'மதிப்பாய்வில்':'Under Review',value:claims.filter(c=>c.status==='under_review').length,color:'text-violet-500'},
            {label:isTamil?'அங்கீகரிக்கப்பட்டது':'Approved',value:claims.filter(c=>c.status==='approved').length,color:'text-emerald-500'},
          ].map(({label,value,color})=>(
            <div key={label} className="rounded-xl border border-border/60 bg-card p-3 text-center">
              <p className={cn('text-2xl font-black',color)}>{value}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      )}
      {isLoading
        ? <div className="space-y-3">{[1,2].map(i=><Skeleton key={i} className="h-24 rounded-xl"/>)}</div>
        : claims.length===0
          ? <EmptyState icon={<FileText className="h-7 w-7"/>} title={cl.noResults} description={cl.noResultsHint}/>
          : <div className="space-y-4">
              {claims.map((claim)=>{
                const sc=claimStatusVariants[claim.status]??claimStatusVariants.draft;
                const stageIdx=claimStages.indexOf(claim.status);
                const isExpanded=expandedId===claim.id;
                return (
                  <Card key={claim.id} className="overflow-hidden transition-all hover:shadow-md">
                    <button type="button" className="w-full p-5 text-left" onClick={()=>setExpandedId(isExpanded?null:claim.id)}>
                      <div className="flex items-start justify-between gap-4 mb-4">
                        <div>
                          <p className="font-semibold text-foreground">{claim.title}</p>
                          <p className="text-xs text-muted-foreground font-mono mt-0.5">{claim.claim_number}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <Badge variant={sc.variant} className="text-xs">{(cl as Record<string,string>)[sc.tKey]}</Badge>
                          {claim.claim_amount&&<span className="text-sm font-bold text-foreground">₹{claim.claim_amount.toLocaleString('en-IN')}</span>}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-[10px] text-muted-foreground">
                          {claimStages.map((s,i)=><span key={s} className={cn('truncate text-center flex-1',i<=stageIdx?'text-brand-500 font-medium':'')}>{stageLabels[s]??s.replace(/_/g,' ')}</span>)}
                        </div>
                        <div className="flex gap-1">
                          {claimStages.map((_,i)=><div key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors',i<=stageIdx?'bg-brand-500':'bg-muted')}/>)}
                        </div>
                      </div>
                      {claim.risk_score!==undefined&&(
                        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-500"/>
                          {cl.riskScore}: <span className={cn('font-semibold',claim.risk_score>70?'text-rose-500':claim.risk_score>40?'text-amber-500':'text-emerald-500')}>{claim.risk_score}/100</span>
                          {claim.estimated_completion&&<><span className="mx-1">·</span><Clock className="h-3.5 w-3.5"/>{formatRelativeDate(claim.estimated_completion)}</>}
                          <ChevronRight className={cn('h-3.5 w-3.5 ml-auto transition-transform',isExpanded&&'rotate-90')}/>
                        </div>
                      )}
                    </button>
                    <AnimatePresence initial={false}>
                      {isExpanded&&(
                        <motion.div key="d" initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}} transition={{duration:0.2}} className="overflow-hidden">
                          <div className="border-t border-border/60 bg-muted/30 p-5 space-y-4">
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                              <div className="rounded-lg bg-background border border-border/60 p-3">
                                <p className="text-[10px] text-muted-foreground">{isTamil?'சம்பவ தேதி':'Incident Date'}</p>
                                <p className="text-sm font-semibold text-foreground mt-0.5">{new Date(claim.incident_date).toLocaleDateString('en-IN')}</p>
                              </div>
                              <div className="rounded-lg bg-background border border-border/60 p-3">
                                <p className="text-[10px] text-muted-foreground">{isTamil?'கோரல் தொகை':'Claim Amount'}</p>
                                <p className="text-sm font-semibold text-foreground mt-0.5">₹{claim.claim_amount?.toLocaleString('en-IN')??'—'}</p>
                              </div>
                              {claim.approved_amount&&(
                                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3">
                                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400">{isTamil?'அங்கீகரிக்கப்பட்ட தொகை':'Approved Amount'}</p>
                                  <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">₹{claim.approved_amount.toLocaleString('en-IN')}</p>
                                </div>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2 pt-1">
                              <Button size="sm" variant="outline" asChild>
                                <Link to={`/claims/${claim.id}`}><FileText className="h-3.5 w-3.5"/>{isTamil?'முழு விவரங்கள்':'Full Details'}</Link>
                              </Button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                );
              })}
            </div>
      }
    </div>
  );
}

// ── Documents Tab ─────────────────────────────────────────────────────────────
function DocumentsTab({ policy }: { policy: Policy }) {
  const { t, isTamil } = useLanguage();
  const docStatusLabel: Record<string,string> = {
    ready: t.workspace.docReady, processing: t.workspace.docProcessing,
  };

  const { data: docs=[], isLoading } = useQuery({
    queryKey: ['docs', policy.id],
    queryFn: async () => {
      const { data } = await api.get(`/api/policies/${policy.id}/documents`);
      return data;
    },
    retry: false,
  });

  // Always show the policy PDF that was uploaded
  const allDocs = docs.length > 0 ? docs : (policy.filename ? [{
    id: 'main', filename: policy.filename,
    file_size: 0, status: 'ready',
    uploaded_at: policy.created_at, mime_type: 'application/pdf',
  }] : []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground">{t.workspace.documents}</h3>
        <Button size="sm" variant="outline" asChild>
          <Link to="/policies/upload"><Upload className="h-3.5 w-3.5"/>{t.common.upload}</Link>
        </Button>
      </div>
      {isLoading
        ? <div className="space-y-3">{[1,2].map(i=><Skeleton key={i} className="h-16 rounded-xl"/>)}</div>
        : allDocs.length === 0
          ? <EmptyState icon={<FolderOpen className="h-7 w-7"/>}
              title={isTamil?'ஆவணங்கள் இல்லை':'No Documents'}
              description={isTamil?'பாலிசி PDF பதிவேற்றப்படவில்லை':'No documents uploaded yet'}/>
          : <div className="space-y-3">
              {allDocs.map((doc: {id:string;filename:string;file_size:number;status:string;uploaded_at:string;mime_type:string}) => (
                <motion.div key={doc.id} initial={{opacity:0,x:-8}} animate={{opacity:1,x:0}}
                  className="flex items-center gap-4 rounded-xl border border-border/60 bg-card p-4 hover:bg-accent/40 transition-colors">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/10">
                    <FileText className="h-5 w-5 text-rose-500"/>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{doc.filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {doc.file_size > 0 ? formatBytes(doc.file_size)+' · ' : ''}{formatRelativeDate(doc.uploaded_at)}
                    </p>
                  </div>
                  <Badge variant={doc.status==='ready'?'success':doc.status==='processing'?'warning':'destructive'} className="text-[10px]">
                    {docStatusLabel[doc.status]??doc.status}
                  </Badge>
                  <Button variant="ghost" size="icon-sm"><Download className="h-4 w-4"/></Button>
                </motion.div>
              ))}
            </div>
      }
    </div>
  );
}

// ── Timeline Tab ──────────────────────────────────────────────────────────────
function TimelineTab({ policy }: { policy: Policy }) {
  const { t, isTamil } = useLanguage();

  const { data: events=[], isLoading } = useQuery<TimelineEvent[]>({
    queryKey: ['timeline', policy.id],
    queryFn: async () => {
      const { data } = await api.get<TimelineEvent[]>(`/api/policies/${policy.id}/timeline`);
      return data;
    },
    retry: false,
  });

  // Always show upload event from policy data
  const builtIn: TimelineEvent[] = [{
    id: 'upload',
    event_type: 'policy_uploaded',
    title: isTamil ? 'பாலிசி பதிவேற்றப்பட்டது' : 'Policy Uploaded',
    description: isTamil
      ? `${policy.filename||'ஆவணம்'} பதிவேற்றப்பட்டது மற்றும் AI பகுப்பாய்வு தொடங்கியது.`
      : `${policy.filename||'Document'} uploaded and AI analysis started.`,
    timestamp: policy.created_at,
    icon_color: 'bg-brand-500',
  }];

  const allEvents = [...(events.length > 0 ? events : builtIn)].sort(
    (a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const iconColor: Record<string,string> = {
    policy_uploaded: 'bg-brand-500', ai_analysis: 'bg-violet-500',
    premium_paid: 'bg-emerald-500', accident_reported: 'bg-amber-500',
    claim_submitted: 'bg-amber-500', documents_uploaded: 'bg-brand-500',
    claim_approved: 'bg-emerald-500', claim_rejected: 'bg-rose-500',
    survey_scheduled: 'bg-cyan-500', policy_renewed: 'bg-teal-500',
  };

  return (
    <div className="space-y-0">
      <h3 className="font-semibold text-foreground mb-6">{t.workspace.timeline}</h3>
      {isLoading
        ? <div className="space-y-4">{[1,2,3].map(i=><Skeleton key={i} className="h-16 rounded-xl"/>)}</div>
        : allEvents.length === 0
          ? <EmptyState icon={<Clock className="h-7 w-7"/>}
              title={isTamil?'நிகழ்வுகள் இல்லை':'No Events Yet'}
              description={isTamil?'பாலிசி நிகழ்வுகள் இங்கே காட்டப்படும்':'Policy events will appear here'}/>
          : allEvents.map((event, i) => (
              <motion.div key={event.id} initial={{opacity:0,x:-12}} animate={{opacity:1,x:0}} transition={{delay:i*0.06}} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm', iconColor[event.event_type]||'bg-muted-foreground')}>
                    <Clock className="h-4 w-4"/>
                  </div>
                  {i < allEvents.length-1 && <div className="my-1 w-px flex-1 bg-border/60 min-h-[24px]"/>}
                </div>
                <div className="pb-6 flex-1">
                  <p className="text-sm font-semibold text-foreground">{event.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{event.description}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1">{formatRelativeDate(event.timestamp)}</p>
                </div>
              </motion.div>
            ))
      }
    </div>
  );
}

// ── Reminders Tab ─────────────────────────────────────────────────────────────
function RemindersTab({ policy }: { policy: Policy }) {
  const { t, isTamil } = useLanguage();

  const { data: reminders=[], isLoading } = useQuery<Reminder[]>({
    queryKey: ['reminders', policy.id],
    queryFn: async () => {
      const { data } = await api.get<Reminder[]>(`/api/policies/${policy.id}/reminders`);
      return data;
    },
    retry: false,
  });

  // Auto-generate expiry reminder from policy data if no API reminders
  const builtIn: Reminder[] = policy.expiry_date ? [{
    id: 'expiry',
    policy_id: policy.id,
    title: isTamil ? 'பாலிசி காலாவதி' : 'Policy Expiry',
    description: isTamil
      ? `${policy.name} ${new Date(policy.expiry_date).toLocaleDateString('en-IN')} அன்று காலாவதியாகும்.`
      : `${policy.name} expires on ${new Date(policy.expiry_date).toLocaleDateString('en-IN')}.`,
    reminder_type: 'policy_expiry',
    due_date: policy.expiry_date,
    urgency: Math.ceil((new Date(policy.expiry_date).getTime()-Date.now())/86400_000) <= 30 ? 'red'
            : Math.ceil((new Date(policy.expiry_date).getTime()-Date.now())/86400_000) <= 90 ? 'yellow' : 'green',
    is_read: false, is_dismissed: false, created_at: policy.created_at,
  }] : [];

  const allReminders = reminders.length > 0 ? reminders : builtIn;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground">{t.workspace.reminders}</h3>
        <Button size="sm" variant="outline"><Plus className="h-3.5 w-3.5"/>{t.reminders.addReminder}</Button>
      </div>
      {isLoading
        ? <div className="space-y-3">{[1,2].map(i=><Skeleton key={i} className="h-20 rounded-xl"/>)}</div>
        : allReminders.length === 0
          ? <EmptyState icon={<Bell className="h-7 w-7"/>}
              title={isTamil?'நினைவூட்டல்கள் இல்லை':'No Reminders'}
              description={isTamil?'காலக்கெடுக்கள் மற்றும் புதுப்பிப்புகள் இங்கே காட்டப்படும்':'Deadlines and renewals will appear here'}/>
          : <div className="space-y-3">
              {allReminders.map((r,i) => (
                <motion.div key={r.id} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*0.07}}
                  className={cn('rounded-xl border border-l-4 p-4', urgencyColors[r.urgency]||'border-l-border bg-muted/30')}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', urgencyDotColors[r.urgency]||'bg-muted-foreground')}/>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{r.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{r.description}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-medium text-foreground">{new Date(r.due_date).toLocaleDateString('en-IN')}</p>
                      <p className="text-[10px] text-muted-foreground">{formatRelativeDate(r.due_date)}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
      }
    </div>
  );
}

// ── Legal Tab ─────────────────────────────────────────────────────────────────
function LegalTab({ policy }: { policy: Policy }) {
  const { t, isTamil } = useLanguage();
  const lg = t.legal;
  const qc = useQueryClient();
  const noticeInputRef = useRef<HTMLInputElement>(null);
  const [uploadedName, setUploadedName] = useState<string|null>(null);
  const [analyzingId, setAnalyzingId] = useState<string|null>(null);
  const [analysisResults, setAnalysisResults] = useState<Record<string,string>>({});

  const { data: notices=[], isLoading } = useQuery<LegalNotice[]>({
    queryKey: ['legal', policy.id],
    queryFn: async () => {
      const { data } = await api.get<LegalNotice[]>(`/api/policies/${policy.id}/legal-notices`);
      return data;
    },
    retry: false,
  });

  // Upload legal notice PDF
  async function handleNoticeUpload(file: File) {
    setUploadedName(file.name);
    const form = new FormData();
    form.append('file', file);
    form.append('policy_id', policy.id);
    try {
      await api.post('/api/legal-notices/upload', form, {headers:{'Content-Type':'multipart/form-data'}});
      qc.invalidateQueries({queryKey:['legal', policy.id]});
    } catch {
      // If endpoint not available, just show uploaded name
    }
  }

  // Analyze a legal notice with AI via chat
  async function handleAnalyzeWithAI(notice: LegalNotice) {
    setAnalyzingId(notice.id);
    try {
      const sid = await chatService.createSession();
      const query = isTamil
        ? `இந்த சட்ட அறிவிப்பை பகுப்பாய்வு செய்யவும்: "${notice.title}" (வகை: ${notice.notice_type}, பெறப்பட்ட தேதி: ${new Date(notice.received_date).toLocaleDateString('en-IN')}). முக்கிய தேதிகள், தேவையான நடவடிக்கைகள் மற்றும் அடுத்த படிகளை விளக்குங்கள்.`
        : `Analyze this legal notice: "${notice.title}" (type: ${notice.notice_type}, received: ${new Date(notice.received_date).toLocaleDateString('en-IN')}). Explain key dates, required actions, risk level, and recommended next steps.`;
      const res = await chatService.sendMessage(query, sid, isTamil?'ta':'en');
      setAnalysisResults(prev => ({...prev, [notice.id]: res.response}));
    } catch {
      setAnalysisResults(prev => ({...prev, [notice.id]: isTamil
        ?'⚠️ AI பகுப்பாய்வு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.'
        :'⚠️ AI analysis failed. Please try again.'}));
    } finally {
      setAnalyzingId(null);
    }
  }

  const legalStatusLabels: Record<string,string> = {
    action_required: t.workspace.legalActionRequired,
    resolved: t.workspace.legalResolved,
    pending: t.workspace.legalPending,
    reviewed: isTamil?'மதிப்பாய்வு செய்யப்பட்டது':'Reviewed',
  };
  const noticeTypeLabels: Record<string,string> = {
    arbitration: t.workspace.noticeArbitration, court: t.workspace.noticeCourt,
    rejection: t.workspace.noticeRejection, legal_notice: isTamil?'சட்ட அறிவிப்பு':'Legal Notice',
    demand_letter: isTamil?'கோரல் கடிதம்':'Demand Letter', other: isTamil?'மற்றவை':'Other',
  };

  return (
    <div className="flex flex-col gap-5">
      <input ref={noticeInputRef} type="file" accept="application/pdf,image/*" className="hidden"
        onChange={(e)=>{const f=e.target.files?.[0];if(f)handleNoticeUpload(f);e.target.value='';}}/>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-foreground">{lg.title}</h3>
          {uploadedName&&<p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
            <CheckCircle2 className="h-3 w-3"/>{isTamil?'பதிவேற்றப்பட்டது:':'Uploaded:'} {uploadedName}
          </p>}
        </div>
        <Button size="sm" variant="outline" onClick={()=>noticeInputRef.current?.click()}>
          <Upload className="h-3.5 w-3.5"/>{lg.uploadNotice}
        </Button>
      </div>

      {isLoading
        ? <div className="space-y-3">{[1].map(i=><Skeleton key={i} className="h-28 rounded-xl"/>)}</div>
        : notices.length === 0
          ? <EmptyState icon={<Scale className="h-7 w-7"/>} title={lg.noNotices} description={lg.noNoticesHint}/>
          : <div className="space-y-3">
              {notices.map((n) => (
                <Card key={n.id} className="p-5 border-l-4 border-l-rose-500">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-foreground">{n.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 capitalize">
                        {noticeTypeLabels[n.notice_type]??n.notice_type.replace(/_/g,' ')} · {lg.received} {formatRelativeDate(n.received_date)}
                      </p>
                    </div>
                    <Badge variant={n.status==='action_required'?'destructive':'secondary'} className="text-[10px] shrink-0">
                      {legalStatusLabels[n.status]??n.status.replace(/_/g,' ')}
                    </Badge>
                  </div>
                  {n.deadline&&<div className="mt-3 flex items-center gap-2 rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0"/>
                    {lg.deadline}: {new Date(n.deadline).toLocaleDateString('en-IN')}
                  </div>}

                  {/* AI Analysis result */}
                  {analysisResults[n.id] && (
                    <div className="mt-3 rounded-xl border border-brand-500/20 bg-brand-500/5 p-4">
                      <p className="text-xs font-semibold text-brand-500 mb-2 flex items-center gap-1.5">
                        <Sparkles className="h-3 w-3"/>
                        {isTamil?'AI பகுப்பாய்வு':'AI Analysis'}
                      </p>
                      <div className="text-xs text-muted-foreground leading-relaxed prose prose-xs max-w-none">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{analysisResults[n.id]}</ReactMarkdown>
                      </div>
                    </div>
                  )}

                  <Button size="sm" variant="outline" className="mt-3 w-full"
                    disabled={analyzingId===n.id}
                    onClick={()=>handleAnalyzeWithAI(n)}>
                    {analyzingId===n.id
                      ?<><Loader2 className="h-3.5 w-3.5 animate-spin"/>{isTamil?'பகுப்பாய்வு செய்கிறது…':'Analyzing…'}</>
                      :<><Sparkles className="h-3.5 w-3.5"/>{lg.analyzeWithAI}</>
                    }
                  </Button>
                </Card>
              ))}
            </div>
      }
    </div>
  );
}

// ── Tab config ────────────────────────────────────────────────────────────────
const TAB_IDS = [
  { id: 'overview',  icon: LayoutDashboard, wKey: 'overview'  },
  { id: 'chat',      icon: MessageSquare,   wKey: 'aiChat'    },
  { id: 'claims',    icon: FileText,        wKey: 'claims'    },
  { id: 'documents', icon: FolderOpen,      wKey: 'documents' },
  { id: 'timeline',  icon: Clock,           wKey: 'timeline'  },
  { id: 'reminders', icon: Bell,            wKey: 'reminders' },
  { id: 'legal',     icon: Scale,           wKey: 'legal'     },
] as const;

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function PolicyWorkspacePage() {
  const { policyId, tab } = useParams<{ policyId: string; tab?: string }>();
  const navigate = useNavigate();
  const { t, isTamil } = useLanguage();
  const qc = useQueryClient();
  const activeTab = TAB_IDS.find((t) => t.id === tab) ? tab! : 'overview';

  const { data: policy, isLoading } = useQuery<Policy>({
    queryKey: ['policy', policyId],
    queryFn: () => policyService.getPolicy(policyId!),
    enabled: !!policyId,
    retry: false,
  });

  // AI analysis mutation — triggered by button or auto when summary missing
  const analyzeMutation = useMutation({
    mutationFn: () => policyService.analyzePolicy(policyId!),
    onSuccess: (updated) => {
      qc.setQueryData(['policy', policyId], updated);
    },
  });

  // Auto-trigger analysis if policy has no summary yet
  useEffect(() => {
    if (policy && !policy.summary && !analyzeMutation.isPending && !analyzeMutation.isSuccess) {
      analyzeMutation.mutate();
    }
  }, [policy]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = (qc.getQueryData<Policy>(['policy', policyId]) ?? policy) as Policy | undefined;

  function handleTabChange(val: string) {
    navigate(`/policies/${policyId}/${val}`, { replace: true });
  }

  if (isLoading || !p) {
    return (
      <div className="flex flex-col gap-6 p-6 md:p-8">
        <Skeleton className="h-10 w-48"/>
        <Skeleton className="h-24 rounded-2xl"/>
        <Skeleton className="h-96 rounded-2xl"/>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8">
      {/* Breadcrumb */}
      <motion.div initial={{opacity:0,y:-8}} animate={{opacity:1,y:0}} className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link to="/policies" className="hover:text-foreground transition-colors flex items-center gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5"/>{t.nav.myPolicies}
        </Link>
        <ChevronRight className="h-3.5 w-3.5"/>
        <span className="text-foreground font-medium truncate max-w-xs">{p.name}</span>
      </motion.div>

      {/* Policy header */}
      <motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:0.05}}
        className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-2xl shadow-lg shadow-brand-500/25">
            {p.policy_type==='health'?'🏥':p.policy_type==='auto'?'🚗':p.policy_type==='home'?'🏠':p.policy_type==='life'?'💙':'📋'}
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">{p.name}</h1>
            <p className="text-sm text-muted-foreground">
              {p.insurer}{p.policy_number&&<> · <span className="font-mono text-xs">{p.policy_number}</span></>}
            </p>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              <Badge variant={p.status==='active'?'success':p.status==='expiring_soon'?'warning':'destructive'} className="text-[10px]">
                {p.status==='active'?t.policies.active:p.status==='expiring_soon'?t.policies.expiringSoon:p.status==='expired'?t.policies.expired:p.status==='cancelled'?t.policies.cancelled:t.policies.pending}
              </Badge>
              <Badge variant={p.risk_level==='low'?'success':p.risk_level==='medium'?'warning':'destructive'} className="text-[10px]">
                {p.risk_level==='low'?t.policies.lowRisk:p.risk_level==='medium'?t.policies.mediumRisk:t.policies.highRisk}
              </Badge>
              {p.coverage_amount>0&&<span className="text-xs text-muted-foreground">
                {t.policies.coverage}: {formatCurrency(p.coverage_amount)}
              </span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {analyzeMutation.isPending&&(
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin"/>
              {isTamil?'AI பகுப்பாய்வு…':'AI analyzing…'}
            </span>
          )}
          <Button variant="outline" size="sm"><Download className="h-3.5 w-3.5"/>{t.workspace.export}</Button>
          <Button size="sm" asChild>
            <Link to={`/claims/new?policy=${p.id}`}><Flag className="h-3.5 w-3.5"/>{t.workspace.reportClaim}</Link>
          </Button>
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div initial={{opacity:0}} animate={{opacity:1}} transition={{delay:0.1}}>
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <div className="overflow-x-auto">
            <TabsList className="mb-6 h-auto flex-nowrap">
              {TAB_IDS.map(({id, icon:Icon, wKey})=>(
                <TabsTrigger key={id} value={id} className="flex items-center gap-2 whitespace-nowrap">
                  <Icon className="h-3.5 w-3.5"/>{t.workspace[wKey]}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <TabsContent value="overview">
            <OverviewTab policy={p} isAnalyzing={analyzeMutation.isPending} onAnalyze={()=>analyzeMutation.mutate()}/>
          </TabsContent>
          <TabsContent value="chat"><ChatTab policy={p}/></TabsContent>
          <TabsContent value="claims"><ClaimsTab policy={p}/></TabsContent>
          <TabsContent value="documents"><DocumentsTab policy={p}/></TabsContent>
          <TabsContent value="timeline"><TimelineTab policy={p}/></TabsContent>
          <TabsContent value="reminders"><RemindersTab policy={p}/></TabsContent>
          <TabsContent value="legal"><LegalTab policy={p}/></TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}
