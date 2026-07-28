import { useState, useRef, useCallback } from 'react'
import { uploadPdf } from '../api/chat'
import { useLanguage } from '../context/LanguageContext'
import Alert from '../components/Alert'
import Spinner from '../components/Spinner'
import { UploadCloud, FileText, CheckCircle, X, Info, Layers, Zap, Lock } from 'lucide-react'

export default function UploadPage() {
  const { t } = useLanguage()
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef()

  const features = [
    { icon: Layers, label: t('upload.features.chunking'), desc: t('upload.features.chunkingDesc') },
    { icon: Zap,    label: t('upload.features.indexing'), desc: t('upload.features.indexingDesc') },
    { icon: Lock,   label: t('upload.features.secure'),   desc: t('upload.features.secureDesc') },
  ]

  const handleFile = (f) => {
    if (!f) return
    if (f.type !== 'application/pdf') { setError(t('upload.errorType')); return }
    if (f.size > 50 * 1024 * 1024) { setError(t('upload.errorSize')); return }
    setFile(f); setResult(null); setError('')
  }

  const handleDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0])
  }, [])

  const handleUpload = async () => {
    if (!file) return
    setUploading(true); setProgress(0); setError(''); setResult(null)
    try {
      const res = await uploadPdf(file, setProgress)
      setResult(res.data); setFile(null)
    } catch (err) {
      const d = err.response?.data?.detail
      setError(typeof d === 'string' ? d : t('upload.errorFail'))
    } finally { setUploading(false); setProgress(0) }
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-mesh py-12 px-4">
      <div className="max-w-2xl mx-auto">

        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-glow mb-4">
            <UploadCloud className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold text-slate-800 mb-2">{t('upload.title')}</h1>
          <p className="text-slate-500 max-w-md mx-auto leading-relaxed">{t('upload.subtitle')}</p>
        </div>

        {error && <div className="mb-4"><Alert message={error} onClose={() => setError('')} /></div>}
        {result && (
          <div className="mb-6 flex items-start gap-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3.5 animate-fade-in-up">
            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-green-800">{t('upload.success')}</p>
              <p className="text-sm text-green-600 mt-0.5">
                <span className="font-medium">{result.filename}</span> — {result.chunks_stored} {t('upload.successDetail')}
              </p>
            </div>
            <button onClick={() => setResult(null)} className="ml-auto text-green-400 hover:text-green-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div
          onClick={() => inputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          className={`relative border-2 border-dashed rounded-2xl p-12 flex flex-col items-center justify-center cursor-pointer transition-all duration-200 ${
            dragging
              ? 'border-brand-400 bg-brand-50 scale-[1.01]'
              : 'border-slate-300 bg-white hover:border-brand-300 hover:bg-brand-50/30 hover:shadow-md'
          }`}
          role="button" tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
          aria-label="Upload PDF drop zone"
        >
          <input ref={inputRef} type="file" accept="application/pdf" className="hidden"
            onChange={(e) => handleFile(e.target.files[0])} aria-hidden="true" />

          {file ? (
            <div className="flex flex-col items-center gap-3 animate-fade-in-up">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-red-400 to-red-600 flex items-center justify-center shadow-md">
                  <FileText className="w-8 h-8 text-white" />
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); setFile(null) }}
                  className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-slate-700 text-white flex items-center justify-center hover:bg-red-500 transition-colors"
                  aria-label="Remove file"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="text-center">
                <p className="font-semibold text-slate-800">{file.name}</p>
                <p className="text-sm text-slate-400 mt-0.5">{(file.size / 1024 / 1024).toFixed(2)} MB · PDF</p>
              </div>
              <p className="text-xs text-brand-500 font-medium">{t('upload.ready')}</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center">
                <UploadCloud className="w-8 h-8 text-slate-400" />
              </div>
              <div>
                <p className="font-semibold text-slate-700">{t('upload.dropzone')}</p>
                <p className="text-sm text-slate-400 mt-1">or <span className="text-brand-500 font-medium">{t('upload.browse')}</span></p>
              </div>
              <p className="text-xs text-slate-400 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">
                {t('upload.constraint')}
              </p>
            </div>
          )}
        </div>

        {uploading && (
          <div className="mt-4 animate-fade-in-up">
            <div className="flex justify-between text-xs text-slate-500 mb-1.5">
              <span className="flex items-center gap-1.5"><Spinner size="sm" className="text-brand-500" /> {t('upload.submitting')}</span>
              <span className="font-medium text-brand-600">{progress}%</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
              <div
                className="h-2 rounded-full bg-gradient-to-r from-brand-500 to-violet-600 transition-all duration-300 shadow-glow"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-slate-400 text-center mt-2">{t('upload.progress')}</p>
          </div>
        )}

        <button
          onClick={handleUpload}
          disabled={!file || uploading}
          className="btn-primary w-full mt-5"
        >
          {uploading
            ? <><Spinner size="sm" /> {t('upload.submitting')}</>
            : <><UploadCloud className="w-4 h-4" /> {t('upload.submit')}</>}
        </button>

        <div className="mt-8 grid grid-cols-3 gap-3">
          {features.map(({ icon: Icon, label, desc }) => (
            <div key={label} className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm text-center card-hover">
              <Icon className="w-5 h-5 text-brand-500 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">{label}</p>
              <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <p>{t('upload.info')}</p>
        </div>
      </div>
    </div>
  )
}
