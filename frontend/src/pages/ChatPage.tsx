import { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, Send, Paperclip, RefreshCw, Copy,
  CheckCircle2, Plus, MessageSquare, Trash2, ChevronRight,
  FileText, AlertTriangle,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { chatService, type BackendChunk } from '@/services/chat.service';
import { useLanguage } from '@/contexts/LanguageContext';
import { useVoice } from '@/contexts/VoiceContext';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { VoiceRecorder } from '@/components/voice/VoiceRecorder';
import { VoicePlayer } from '@/components/voice/VoicePlayer';
import { cn } from '@/utils/cn';
import { formatRelativeDate } from '@/utils/format';

// ── Local message type (frontend-only) ───────────────────────────────────────
interface LocalMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  chunks?: BackendChunk[];
  error?: boolean;
}

// ── Local session record ──────────────────────────────────────────────────────
interface LocalSession {
  id: string;
  title: string;
  created_at: string;
  message_count: number;
}

// ── Suggested prompts ─────────────────────────────────────────────────────────
const PROMPTS_EN = [
  'What does my policy cover for emergency surgery?',
  'How do I file a cashless claim?',
  'Explain my pre-existing disease exclusions',
  'What documents do I need for a car accident claim?',
  'What is the waiting period for my policy?',
  'How is my premium calculated?',
];

const PROMPTS_TA = [
  'அவசர அறுவைசிகிச்சைக்கு என் பாலிசி என்ன கவர் செய்கிறது?',
  'நான் எவ்வாறு கேஷ்லெஸ் கோரலை தாக்கல் செய்வது?',
  'என் முன்-இருக்கும் நோய் விலக்குகளை விளக்குங்கள்',
  'கார் விபத்து கோரலுக்கு என்ன ஆவணங்கள் தேவை?',
  'என் பாலிசிக்கு காத்திருப்பு காலம் என்ன?',
  'என் பிரீமியம் எவ்வாறு கணக்கிடப்படுகிறது?',
];

function makeWelcome(isTamil: boolean): LocalMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    content: isTamil
      ? `வணக்கம்! நான் உங்கள் **PolicyGuard AI உதவியாளர்** 🛡️\n\nநான் இதில் உதவ முடியும்:\n- பாலிசி கவரேஜ் மற்றும் விலக்குகளை புரிந்துகொள்வது\n- கோரல்கள் தாக்கல் செய்வதற்கான வழிகாட்டுதல்\n- சட்ட அறிவிப்புகள் மற்றும் நிராகரிப்பு கடிதங்களை விளக்குவது\n- பிரீமியம் மற்றும் புதுப்பித்தல் ஆலோசனை\n\nஒரு கோள்வியை தட்டச்சு செய்யுங்கள் அல்லது கீழே உள்ள பரிந்துரைகளில் ஒன்றை கிளிக் செய்யுங்கள்.`
      : `Hello! I'm your **PolicyGuard AI Assistant** 🛡️\n\nI can help you with:\n- Understanding your policy coverage and exclusions\n- Guidance on filing claims\n- Explaining legal notices and rejection letters\n- Premium calculations and renewal advice\n\nType a question or click a suggestion below.`,
    created_at: new Date().toISOString(),
  };
}

// ── Source chunks accordion ───────────────────────────────────────────────────
function SourceChunks({ chunks }: { chunks: BackendChunk[] }) {
  const [open, setOpen] = useState(false);
  if (!chunks.length) return null;
  return (
    <div className="mt-2">
      <button onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 text-[10px] text-brand-500 hover:text-brand-600 transition-colors">
        <FileText className="h-3 w-3" />
        {open ? 'Hide' : 'Show'} {chunks.length} source{chunks.length > 1 ? 's' : ''}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}
            className="overflow-hidden mt-2 space-y-2">
            {chunks.map((c, i) => (
              <div key={i} className="rounded-lg border border-border/50 bg-muted/40 p-2.5 text-[11px] text-muted-foreground">
                {c.page && <span className="font-medium text-foreground mr-2">Page {c.page}</span>}
                {c.similarity !== undefined && (
                  <span className="text-brand-500 mr-2">{(c.similarity * 100).toFixed(0)}% match</span>
                )}
                <p className="mt-1 leading-relaxed line-clamp-3">{c.text}</p>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ChatPage() {
  const { user } = useAuth();
  const { language, isTamil, t } = useLanguage();
  const { prefs } = useVoice();
  const ct = t.chat;

  const [sessions, setSessions] = useState<LocalSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalMessage[]>([makeWelcome(isTamil)]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Auto-send after voice recording if preference is set
  const handleFinalTranscript = useCallback((text: string) => {
    setInput(text);
    if (prefs.autoSendOnSilence && text.trim()) {
      send(text);
    }
  }, [prefs.autoSendOnSilence]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-generate welcome message when language changes
  useEffect(() => {
    setMessages(prev => {
      if (prev[0]?.id === 'welcome') {
        return [makeWelcome(isTamil), ...prev.slice(1)];
      }
      return prev;
    });
  }, [isTamil]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const send = useCallback(async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMsg: LocalMessage = {
      id: `u${Date.now()}`,
      role: 'user',
      content: content.trim(),
      created_at: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    setConnectionError(false);

    try {
      // Create session on first real message if needed
      let sid = activeSessionId;
      if (!sid) {
        sid = await chatService.createSession();
        setActiveSessionId(sid);
        setSessions(prev => [{
          id: sid!,
          title: content.slice(0, 50),
          created_at: new Date().toISOString(),
          message_count: 0,
        }, ...prev]);
      }

      // When Tamil is selected, prepend a language instruction so the AI
      // always replies in Tamil regardless of whether the user typed in
      // English, Tanglish, or Tamil.
      const queryWithLang = isTamil
        ? `[IMPORTANT: You MUST reply entirely in Tamil (தமிழ்) language regardless of what language the user typed in. Do not use English except for proper nouns, policy terms, and clause numbers.]\n\n${content.trim()}`
        : content.trim();

      // Call the real backend
      const res = await chatService.sendMessage(queryWithLang, sid, language);

      // Detect rate-limit message returned by backend as normal text
      const isRateLimit = res.response.includes('daily AI usage limit') || res.response.includes('tokens per day');

      const assistantMsg: LocalMessage = {
        id: `a${Date.now()}`,
        role: 'assistant',
        content: isRateLimit
          ? (isTamil
              ? '⏳ **நாளின் AI வரம்பை எட்டிவிட்டீர்கள்.** சில நிமிடங்கள் காத்திருந்து மீண்டும் முயற்சிக்கவும். (Groq இலவச அடுக்கு: நாளுக்கான டோக்கன் வரம்பு)'
              : '⏳ **Daily AI usage limit reached.** Please wait a few minutes and try again.\n\n*(Groq free tier: tokens-per-day limit. Resets at midnight UTC.)*')
          : res.response,
        created_at: new Date().toISOString(),
        chunks: res.retrieved_chunks,
        error: isRateLimit,
      };

      setMessages(prev => [...prev, assistantMsg]);
      setSessions(prev => prev.map(s => s.id === sid ? { ...s, message_count: s.message_count + 2 } : s));

    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number }; code?: string; message?: string };
      const status = axiosErr?.response?.status;
      const isTimeout = axiosErr?.code === 'ECONNABORTED' || axiosErr?.message?.includes('timeout');

      let errMsg: string;
      if (isTimeout) {
        errMsg = isTamil
          ? '⏳ AI பதில் அளிக்க அதிக நேரம் எடுத்தது. மீண்டும் முயற்சிக்கவும்.'
          : '⏳ The AI is taking longer than expected. Please try again.';
      } else if (!navigator.onLine || !status) {
        setConnectionError(true);
        errMsg = isTamil
          ? '❌ **இணைப்பு தோல்வி** — பின்னணி சேவையகம் இயங்கவில்லை.\n\nதயவுசெய்து FastAPI பின்னணியை தொடங்கவும்:\n```\nuvicorn app.main:app --reload\n```'
          : '❌ **Connection failed** — the backend server is not running.\n\nPlease start the FastAPI backend:\n```\nuvicorn app.main:app --reload\n```';
      } else if (status === 401) {
        errMsg = isTamil ? '🔒 அமர்வு காலாவதியானது. மீண்டும் உள்நுழையவும்.' : '🔒 Session expired. Please sign in again.';
      } else if (status === 503 || status === 502) {
        errMsg = isTamil
          ? '⚠️ **AI சேவை தயாராக இல்லை** — ஒரு PDF பாலிசியை முதலில் பதிவேற்றவும், பிறகு மீண்டும் முயற்சிக்கவும்.'
          : '⚠️ **AI service not ready** — please upload a PDF policy first, then try again.';
      } else {
        errMsg = isTamil
          ? '⚠️ பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.'
          : '⚠️ An error occurred. Please try again.';
      }

      setMessages(prev => [...prev, {
        id: `err${Date.now()}`,
        role: 'assistant',
        content: errMsg,
        created_at: new Date().toISOString(),
        error: true,
      }]);
    } finally {
      setIsLoading(false);
    }
  }, [activeSessionId, isLoading, language, isTamil]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
  }

  function newChat() {
    setActiveSessionId(null);
    setMessages([makeWelcome(isTamil)]);
    setInput('');
    setConnectionError(false);
  }

  function copyMsg(id: string, content: string) {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function deleteSession(id: string) {
    try { await chatService.deleteSession(id); } catch { /* ignore */ }
    setSessions(prev => prev.filter(s => s.id !== id));
    if (activeSessionId === id) newChat();
  }

  const prompts = isTamil ? PROMPTS_TA : PROMPTS_EN;
  const showWelcome = messages.length <= 1;

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden">
      {/* ── Session sidebar ──────────────────────────────────────────────── */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border/60 bg-background/80 md:flex">
        <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
          <p className="text-sm font-semibold text-foreground">{ct.conversations}</p>
          <Button size="icon-sm" variant="ghost" onClick={newChat} title={ct.newChat}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              {isTamil ? 'இன்னும் உரையாடல்கள் இல்லை' : 'No conversations yet'}
            </p>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className={cn('group flex items-start gap-2 rounded-xl p-3 cursor-pointer transition-colors', s.id === activeSessionId ? 'bg-brand-500/10 border border-brand-500/20' : 'hover:bg-accent/60')}>
                <button onClick={() => { setActiveSessionId(s.id); setMessages([makeWelcome(isTamil)]); }}
                  className="flex flex-1 items-start gap-2 min-w-0 text-left">
                  <div className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', s.id === activeSessionId ? 'bg-brand-500' : 'bg-muted')}>
                    <MessageSquare className={cn('h-3.5 w-3.5', s.id === activeSessionId ? 'text-white' : 'text-muted-foreground')} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{s.title}</p>
                    <p className="text-[10px] text-muted-foreground">{s.message_count} msgs · {formatRelativeDate(s.created_at)}</p>
                  </div>
                </button>
                <button onClick={() => deleteSession(s.id)}
                  className="hidden group-hover:flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-destructive transition-colors">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-border/50 p-3">
          <Link to="/policies" className="flex items-center gap-2 rounded-xl border border-border/60 px-3 py-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
            <Shield className="h-4 w-4 text-brand-500" />
            {ct.switchWorkspace}
            <ChevronRight className="h-3.5 w-3.5 ml-auto" />
          </Link>
        </div>
      </aside>

      {/* ── Main chat ────────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-border/50 bg-background/80 px-5 py-3 backdrop-blur-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-sm">
            <Shield className="h-4 w-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">{ct.title}</p>
            <p className="text-[10px] text-muted-foreground">{ct.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {activeSessionId && (
              <Badge variant="success" className="text-[10px]">{ct.sessionActive}</Badge>
            )}
            {connectionError && (
              <Badge variant="destructive" className="text-[10px] flex items-center gap-1">
                <AlertTriangle className="h-2.5 w-2.5" />
                {isTamil ? 'இணைப்பு இல்லை' : 'Disconnected'}
              </Badge>
            )}
            <Button variant="ghost" size="icon-sm" onClick={newChat} title={ct.clearChat}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-5 md:px-8">
          {messages.map((msg) => (
            <motion.div key={msg.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              {msg.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-sm mt-0.5">
                  <Shield className="h-4 w-4 text-white" />
                </div>
              )}
              <div className={cn('group flex flex-col gap-1 max-w-[80%] md:max-w-[72%]')}>
                <div className={cn(
                  'rounded-2xl px-4 py-3 text-sm leading-relaxed',
                  msg.role === 'user'
                    ? 'rounded-br-sm bg-brand-500 text-white'
                    : msg.error
                    ? 'rounded-tl-sm border border-destructive/30 bg-destructive/5 text-foreground'
                    : 'rounded-tl-sm border border-border/60 bg-card text-foreground',
                )}>
                  {msg.role === 'assistant' ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                      p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                      ul: ({ children }) => <ul className="ml-4 mb-2 space-y-1 list-disc">{children}</ul>,
                      ol: ({ children }) => <ol className="ml-4 mb-2 space-y-1 list-decimal">{children}</ol>,
                      li: ({ children }) => <li className="text-foreground">{children}</li>,
                      strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                      blockquote: ({ children }) => <blockquote className="border-l-2 border-brand-500/50 pl-3 text-muted-foreground italic my-2">{children}</blockquote>,
                      code: ({ children, className }) => {
                        const isBlock = className?.includes('language-');
                        return isBlock
                          ? <pre className="rounded-lg bg-muted p-3 text-xs font-mono overflow-x-auto my-2"><code>{children}</code></pre>
                          : <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">{children}</code>;
                      },
                    }}>{msg.content}</ReactMarkdown>
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>

                {/* Source chunks */}
                {msg.chunks && msg.chunks.length > 0 && (
                  <div className="px-1">
                    <SourceChunks chunks={msg.chunks} />
                  </div>
                )}

                {/* Action row */}
                {msg.role === 'assistant' && !msg.error && (
                  <div className="flex items-center gap-1.5 pl-1">
                    <VoicePlayer messageId={msg.id} content={msg.content} />
                    <button onClick={() => copyMsg(msg.id, msg.content)}
                      className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                      title={ct.copyResponse}>
                      {copiedId === msg.id ? <CheckCircle2 className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    </button>
                    <span className="text-[10px] text-muted-foreground/50">{formatRelativeDate(msg.created_at)}</span>
                  </div>
                )}
              </div>
              {msg.role === 'user' && (
                <Avatar name={user?.full_name ?? 'User'} size="sm" className="mt-0.5 shrink-0" />
              )}
            </motion.div>
          ))}

          {/* Typing indicator */}
          {isLoading && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700">
                <Shield className="h-4 w-4 text-white" />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-border/60 bg-card px-4 py-3">
                  {[0, 1, 2].map((i) => (
                    <motion.span key={i} className="h-2 w-2 rounded-full bg-brand-500/70"
                      animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 0.9, delay: i * 0.2, repeat: Infinity }} />
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground px-1">
                  {isTamil ? 'AI பகுப்பாய்வு செய்கிறது… (60 வினாடிகள் வரை ஆகலாம்)' : 'AI is analyzing… (may take up to 60s)'}
                </p>
              </div>
            </motion.div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Suggested prompts */}
        {showWelcome && (
          <div className="border-t border-border/50 bg-background/50 px-4 pb-2 pt-3 md:px-8">
            <p className="mb-2 text-xs text-muted-foreground">{ct.suggestedTitle}</p>
            <div className="flex flex-wrap gap-2">
              {prompts.map((p) => (
                <button key={p} onClick={() => send(p)}
                  className="rounded-xl border border-border/60 bg-background px-3 py-1.5 text-xs text-muted-foreground transition-all hover:border-brand-500/50 hover:bg-brand-500/5 hover:text-brand-600 dark:hover:text-brand-400">
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="border-t border-border/50 p-4 md:px-8">
          <div className={cn(
            'flex items-end gap-3 rounded-2xl border bg-background px-4 py-3 shadow-sm transition-all',
            'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30',
            connectionError ? 'border-destructive/40' : 'border-input',
          )}>
            <button className="text-muted-foreground hover:text-foreground transition-colors shrink-0" aria-label="Attach file">
              <Paperclip className="h-4.5 w-4.5" />
            </button>
            <textarea
              ref={textRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={ct.inputPlaceholder}
              rows={1}
              disabled={isLoading}
              className="flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none max-h-32 py-0.5 disabled:opacity-50"
              style={{ height: 'auto' }}
              onInput={(e) => {
                const t = e.currentTarget;
                t.style.height = 'auto';
                t.style.height = `${Math.min(t.scrollHeight, 128)}px`;
              }}
            />
            <VoiceRecorder
              onTranscript={(text) => setInput(text)}
              onFinalTranscript={handleFinalTranscript}
              disabled={isLoading}
            />
            <Button
              size="icon"
              onClick={() => send(input)}
              disabled={!input.trim() || isLoading}
              className="h-9 w-9 shrink-0 rounded-xl"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-2 text-center text-[10px] text-muted-foreground">
            {ct.disclaimer}
          </p>
        </div>
      </div>
    </div>
  );
}
