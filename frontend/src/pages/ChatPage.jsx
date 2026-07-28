import { useState, useEffect, useRef, useCallback } from 'react'
import { sendChat, newSession, getSession, deleteSession, getHealth } from '../api/chat'
import { useLanguage } from '../context/LanguageContext'
import SessionSidebar from '../components/SessionSidebar'
import ChatMessage from '../components/ChatMessage'
import Alert from '../components/Alert'
import Spinner from '../components/Spinner'
import { Send, AlertTriangle, MessageSquare, Sparkles, Menu, X, Shield, FileSearch, HelpCircle } from 'lucide-react'

const SESSION_STORAGE_KEY = 'policylens_sessions'

function loadStoredSessions() {
  try { return JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || '[]') }
  catch { return [] }
}
function storeSessions(s) { localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(s)) }

function TypingIndicator() {
  return (
    <div className="flex gap-3 animate-fade-in-up">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center shadow-md flex-shrink-0 mt-0.5">
        <Sparkles className="w-4 h-4 text-white" />
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
        <div className="w-2 h-2 rounded-full bg-slate-400 typing-dot" />
        <div className="w-2 h-2 rounded-full bg-slate-400 typing-dot" />
        <div className="w-2 h-2 rounded-full bg-slate-400 typing-dot" />
      </div>
    </div>
  )
}

function EmptyState({ onSuggestion, t }) {
  const suggestions = t('chat.suggestions')
  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 px-6 text-center animate-fade-in-up">
      <div className="relative">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 flex items-center justify-center shadow-glow">
          <MessageSquare className="w-10 h-10 text-white" />
        </div>
        <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-green-400 border-2 border-white flex items-center justify-center">
          <Sparkles className="w-3 h-3 text-white" />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-bold text-slate-800 mb-1">{t('chat.emptyTitle')}</h3>
        <p className="text-sm text-slate-500 max-w-xs leading-relaxed">{t('chat.emptySubtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-2 justify-center max-w-sm">
        {Array.isArray(suggestions) && suggestions.map((s) => (
          <button
            key={s}
            onClick={() => onSuggestion(s)}
            className="text-xs px-3 py-1.5 bg-white border border-slate-200 rounded-full text-slate-600 hover:border-brand-300 hover:text-brand-600 hover:bg-brand-50 transition-all shadow-sm"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-6 text-xs text-slate-400">
        <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> {t('chat.hints.secure')}</span>
        <span className="flex items-center gap-1"><FileSearch className="w-3 h-3" /> {t('chat.hints.rag')}</span>
        <span className="flex items-center gap-1"><HelpCircle className="w-3 h-3" /> {t('chat.hints.multiAgent')}</span>
      </div>
    </div>
  )
}

export default function ChatPage() {
  const { lang, t } = useLanguage()
  const [sessions, setSessions] = useState(loadStoredSessions)
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [messages, setMessages] = useState([])
  const [query, setQuery] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [creatingSession, setCreatingSession] = useState(false)
  const [error, setError] = useState('')
  const [systemReady, setSystemReady] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const bottomRef = useRef(null)
  const textareaRef = useRef(null)

  useEffect(() => {
    getHealth().then((r) => setSystemReady(r.data.orchestrator_ready)).catch(() => setSystemReady(false))
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const handleNewSession = useCallback(async () => {
    setCreatingSession(true); setError('')
    try {
      const res = await newSession()
      const id = res.data.session_id
      const newSess = { id, label: t('chat.conversation') }
      const updated = [newSess, ...sessions]
      setSessions(updated); storeSessions(updated)
      setActiveSessionId(id); setMessages([])
    } catch { setError(t('chat.errorSession')) }
    finally { setCreatingSession(false) }
  }, [sessions, t])

  const handleSelectSession = useCallback(async (id) => {
    if (id === activeSessionId) return
    setActiveSessionId(id); setMessages([]); setLoadingHistory(true); setError('')
    try {
      const res = await getSession(id)
      setMessages(res.data.messages)
    } catch { setError(t('chat.errorHistory')) }
    finally { setLoadingHistory(false) }
  }, [activeSessionId, t])

  const handleDeleteSession = useCallback(async (id) => {
    try { await deleteSession(id) } catch { }
    const updated = sessions.filter((s) => s.id !== id)
    setSessions(updated); storeSessions(updated)
    if (activeSessionId === id) { setActiveSessionId(null); setMessages([]) }
  }, [sessions, activeSessionId])

  const handleSend = useCallback(async (overrideQuery) => {
    const trimmed = (overrideQuery || query).trim()
    if (!trimmed || sending) return
    if (!activeSessionId) { setError(t('chat.errorNoSession')); return }

    const userMsg = { id: Date.now(), role: 'user', content: trimmed, created_at: new Date().toISOString() }
    setMessages((p) => [...p, userMsg])
    setQuery(''); setSending(true); setError('')

    try {
      const res = await sendChat(trimmed, activeSessionId, lang)
      const d = res.data
      setMessages((p) => [...p, {
        id: Date.now() + 1, role: 'assistant',
        content: d.response, retrieved_chunks: d.retrieved_chunks,
        created_at: new Date().toISOString(),
      }])
      setSessions((prev) => {
        const idx = prev.findIndex((s) => s.id === activeSessionId)
        if (idx !== -1 && prev[idx].label === t('chat.conversation')) {
          const updated = [...prev]
          updated[idx] = { ...updated[idx], label: trimmed.slice(0, 38) + (trimmed.length > 38 ? '…' : '') }
          storeSessions(updated); return updated
        }
        return prev
      })
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('chat.errorAI'))
      setMessages((p) => p.filter((m) => m.id !== userMsg.id))
    } finally {
      setSending(false)
      textareaRef.current?.focus()
    }
  }, [query, sending, activeSessionId, lang, t])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const noSession = !activeSessionId
  const noMessages = messages.length === 0

  return (
    <div className="flex h-[calc(100vh-3.5rem)] overflow-hidden bg-slate-50">
      <div className={`${sidebarOpen ? 'flex' : 'hidden'} lg:flex flex-col flex-shrink-0`}>
        <SessionSidebar
          sessions={sessions} activeSessionId={activeSessionId}
          onSelectSession={handleSelectSession} onNewSession={handleNewSession}
          onDeleteSession={handleDeleteSession} creatingSession={creatingSession}
        />
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-2.5 bg-white border-b border-slate-200 shadow-sm">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <div className="flex-1 flex items-center gap-2 min-w-0">
            {activeSessionId && (
              <div className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0 animate-pulse-slow" />
            )}
            <span className="text-sm font-medium text-slate-700 truncate">
              {activeSessionId
                ? sessions.find((s) => s.id === activeSessionId)?.label || t('chat.conversation')
                : t('chat.title')}
            </span>
          </div>

          {!systemReady && (
            <span className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full font-medium">
              <AlertTriangle className="w-3 h-3" />
              {t('chat.aiNotReady')}
            </span>
          )}
          {systemReady && (
            <span className="flex items-center gap-1.5 text-xs text-green-600 bg-green-50 border border-green-200 px-2.5 py-1 rounded-full font-medium">
              <span className="pulse-dot" />
              {t('chat.online')}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-6">
          {(noSession || noMessages) && !loadingHistory && (
            <EmptyState
              t={t}
              onSuggestion={(s) => { if (!activeSessionId) return; setQuery(s); setTimeout(() => handleSend(s), 0) }}
            />
          )}

          {loadingHistory && (
            <div className="flex justify-center items-center h-32">
              <div className="flex flex-col items-center gap-3">
                <Spinner size="lg" className="text-brand-400" />
                <p className="text-sm text-slate-400">{t('chat.loadingConversation')}</p>
              </div>
            </div>
          )}

          {!loadingHistory && (
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((msg) => <ChatMessage key={msg.id} message={msg} />)}
              {sending && <TypingIndicator />}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {error && (
          <div className="px-4 pb-2 max-w-3xl mx-auto w-full">
            <Alert message={error} onClose={() => setError('')} />
          </div>
        )}

        <div className="bg-white border-t border-slate-200 px-4 py-3 shadow-[0_-1px_8px_rgba(0,0,0,0.04)]">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100 transition-all">
              <textarea
                ref={textareaRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder={noSession ? t('chat.inputPlaceholderNoSession') : t('chat.inputPlaceholder')}
                disabled={noSession || sending}
                className="flex-1 resize-none bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none disabled:opacity-50 py-1 max-h-36 overflow-y-auto scrollbar-thin"
                style={{ minHeight: '28px' }}
                onInput={(e) => {
                  e.target.style.height = 'auto'
                  e.target.style.height = Math.min(e.target.scrollHeight, 144) + 'px'
                }}
                aria-label="Chat input"
              />
              <button
                onClick={() => handleSend()}
                disabled={!query.trim() || noSession || sending}
                className="flex-shrink-0 w-9 h-9 flex items-center justify-center bg-gradient-to-br from-brand-500 to-violet-600 hover:from-brand-600 hover:to-violet-700 text-white rounded-xl transition-all shadow-glow disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
                aria-label="Send"
              >
                {sending ? <Spinner size="sm" className="text-white" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-slate-400 text-center mt-2">{t('chat.inputHint')}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
