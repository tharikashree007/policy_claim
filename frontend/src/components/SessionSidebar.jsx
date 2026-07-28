import { Plus, Trash2, MessageSquare, Sparkles } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import Spinner from './Spinner'

export default function SessionSidebar({
  sessions, activeSessionId,
  onSelectSession, onNewSession, onDeleteSession, creatingSession,
}) {
  const { t } = useLanguage()

  return (
    <aside className="w-64 flex-shrink-0 flex flex-col h-full bg-slate-900 text-white">
      <div className="px-4 py-4 border-b border-slate-700/60">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-400" />
            <span className="text-sm font-semibold text-slate-200">{t('chat.conversations')}</span>
          </div>
          <button
            onClick={onNewSession}
            disabled={creatingSession}
            className="w-7 h-7 rounded-lg bg-brand-500/20 hover:bg-brand-500/40 flex items-center justify-center text-brand-400 hover:text-brand-300 transition-all disabled:opacity-50"
            title={t('chat.newSession')}
          >
            {creatingSession ? <Spinner size="sm" /> : <Plus className="w-4 h-4" />}
          </button>
        </div>
        <button
          onClick={onNewSession}
          disabled={creatingSession}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-brand-500 to-violet-600 hover:from-brand-600 hover:to-violet-700 text-white text-xs font-semibold py-2 rounded-lg transition-all disabled:opacity-50 shadow-glow"
        >
          {creatingSession ? <Spinner size="sm" /> : <Plus className="w-3.5 h-3.5" />}
          {t('chat.newChat')}
        </button>
      </div>

      <ul className="flex-1 overflow-y-auto scrollbar-thin py-2 space-y-0.5 px-2">
        {sessions.length === 0 && (
          <li className="px-2 py-8 text-center">
            <MessageSquare className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-500">{t('chat.noConversations')}</p>
            <p className="text-xs text-slate-600 mt-1">{t('chat.noConversationsHint')}</p>
          </li>
        )}
        {sessions.map((s) => {
          const active = activeSessionId === s.id
          return (
            <li key={s.id}>
              <button
                onClick={() => onSelectSession(s.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm transition-all group ${
                  active
                    ? 'bg-brand-500/20 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? 'bg-brand-400' : 'bg-slate-600 group-hover:bg-slate-400'}`} />
                <span className="flex-1 truncate text-xs leading-relaxed">{s.label || s.id.slice(0, 18) + '…'}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); onDeleteSession(s.id) }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-400 transition-all flex-shrink-0"
                  title={t('chat.delete')}
                  aria-label={t('chat.delete')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="px-4 py-3 border-t border-slate-700/60">
        <p className="text-xs text-slate-600 text-center">{t('chat.footer')}</p>
      </div>
    </aside>
  )
}
