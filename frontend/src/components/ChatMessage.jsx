import ReactMarkdown from 'react-markdown'
import ChunkAccordion from './ChunkAccordion'
import { User, Sparkles } from 'lucide-react'

export default function ChatMessage({ message }) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex gap-3 animate-fade-in-up ${isUser ? 'flex-row-reverse' : ''}`}>
      {/* Avatar */}
      <div className="flex-shrink-0 mt-0.5">
        {isUser ? (
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-violet-600 flex items-center justify-center shadow-glow">
            <User className="w-4 h-4 text-white" />
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center shadow-md">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className={`max-w-[78%] flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}>
        {/* Role label */}
        <span className="text-xs font-medium text-slate-400 px-1">
          {isUser ? 'You' : 'PolicyLens AI'}
        </span>

        {/* Bubble */}
        <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
          isUser
            ? 'bg-gradient-to-br from-brand-500 to-violet-600 text-white rounded-tr-sm shadow-glow'
            : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm shadow-sm'
        }`}>
          {isUser ? (
            <p>{message.content}</p>
          ) : (
            <div className="prose prose-sm max-w-none
              prose-headings:text-slate-800 prose-headings:font-semibold
              prose-p:text-slate-700 prose-p:leading-relaxed
              prose-strong:text-slate-800 prose-strong:font-semibold
              prose-ul:text-slate-700 prose-li:text-slate-700
              prose-code:bg-slate-100 prose-code:text-brand-600 prose-code:px-1 prose-code:rounded
              prose-a:text-brand-600 prose-a:no-underline hover:prose-a:underline">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>
          )}
        </div>

        {/* Source chunks */}
        {!isUser && message.retrieved_chunks?.length > 0 && (
          <div className="w-full">
            <ChunkAccordion chunks={message.retrieved_chunks} />
          </div>
        )}

        {/* Timestamp */}
        {message.created_at && (
          <span className="text-xs text-slate-400 px-1">
            {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>
    </div>
  )
}
