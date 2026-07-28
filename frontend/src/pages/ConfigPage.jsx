import { useState, useEffect } from 'react'
import { getConfig, getHealth } from '../api/chat'
import { useLanguage } from '../context/LanguageContext'
import Spinner from '../components/Spinner'
import Alert from '../components/Alert'
import { Settings, Activity } from 'lucide-react'

export default function ConfigPage() {
  const { t } = useLanguage()
  const [config, setConfig] = useState(null)
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const [cfgRes, hRes] = await Promise.all([getConfig(), getHealth()])
        setConfig(cfgRes.data)
        setHealth(hRes.data)
      } catch {
        setError(t('config.errorLoad'))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" className="text-brand-500" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto py-12 px-4">
      <h1 className="text-2xl font-bold text-slate-800 mb-8 flex items-center gap-2">
        <Settings className="w-6 h-6 text-brand-500" />
        {t('config.title')}
      </h1>

      <Alert message={error} onClose={() => setError('')} />

      {health && (
        <div className={`mb-6 flex items-center gap-3 p-4 rounded-xl border ${
          health.orchestrator_ready
            ? 'bg-green-50 border-green-200 text-green-700'
            : 'bg-yellow-50 border-yellow-200 text-yellow-700'
        }`}>
          <Activity className="w-5 h-5 flex-shrink-0" />
          <div>
            <p className="font-medium">
              System {health.status} — v{health.version}
            </p>
            <p className="text-sm opacity-80">
              Orchestrator: {health.orchestrator_ready ? t('config.orchestratorReady') : t('config.orchestratorNotReady')}
            </p>
          </div>
        </div>
      )}

      {config && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-5 py-3 text-slate-500 font-medium">Setting</th>
                <th className="text-left px-5 py-3 text-slate-500 font-medium">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                { label: t('config.labels.model'),       value: config.model },
                { label: t('config.labels.embedding'),   value: config.embedding_model },
                { label: t('config.labels.topK'),        value: config.top_k },
                { label: t('config.labels.chunkSize'),   value: config.chunk_size },
                { label: t('config.labels.chunkOverlap'),value: config.chunk_overlap },
                { label: t('config.labels.temperature'), value: config.llm_temperature },
                { label: t('config.labels.maxTokens'),   value: config.llm_max_tokens },
              ].map(({ label, value }) => (
                <tr key={label} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-3 text-slate-500">{label}</td>
                  <td className="px-5 py-3 text-slate-800 font-mono">{String(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-400 mt-4 text-center">{t('config.readOnly')}</p>
    </div>
  )
}
