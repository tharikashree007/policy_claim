import { useState } from 'react'
import { ChevronDown, ChevronUp, BookOpen, BarChart2 } from 'lucide-react'

export default function ChunkAccordion({ chunks }) {
  const [open, setOpen] = useState(false)
  if (!chunks || chunks.length === 0) return null

  return (
    <div className="mt-1.5 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        aria-expanded={open}
      >
        <span className="flex items-center gap-1.5 font-medium">
          <BookOpen className="w-3.5 h-3.5 text-brand-400" />
          {chunks.length} source chunk{chunks.length > 1 ? 's' : ''} referenced
        </span>
        {open
          ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        }
      </button>

      {open && (
        <div className="divide-y divide-slate-200 max-h-64 overflow-y-auto scrollbar-thin">
          {chunks.map((chunk, i) => (
            <div key={i} className="px-3.5 py-3 bg-white">
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                {chunk.page != null && (
                  <span className="inline-flex items-center gap-1 text-xs bg-brand-50 text-brand-600 border border-brand-100 px-2 py-0.5 rounded-full font-medium">
                    Page {chunk.page}
                  </span>
                )}
                {chunk.similarity != null && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                    <BarChart2 className="w-3 h-3" />
                    {(chunk.similarity * 100).toFixed(0)}% relevance
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">{chunk.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
