import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import Alert from '../components/Alert'
import Spinner from '../components/Spinner'
import { Mail, Lock, ArrowRight, Brain, FileSearch, CheckCircle2 } from 'lucide-react'

export default function LoginPage() {
  const { login, loading } = useAuth()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [showPass, setShowPass] = useState(false)

  const features = [
    { icon: FileSearch, text: t('login.features.upload') },
    { icon: Brain,      text: t('login.features.ai') },
    { icon: CheckCircle2, text: t('login.features.claim') },
  ]

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const result = await login(form.email, form.password)
    if (result.success) navigate('/chat')
    else setError(result.message)
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-mesh flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute -top-20 -left-20 w-96 h-96 bg-brand-200/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-10 w-80 h-80 bg-violet-200/30 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center gap-3 relative z-10">
          <img src="/logo.svg" alt="PolicyLens AI" className="w-10 h-10" />
          <span className="text-xl font-bold text-slate-800">{t('brand')}</span>
        </div>

        <div className="relative z-10">
          <h2 className="text-4xl font-extrabold text-slate-800 leading-tight mb-4">
            <span className="text-gradient">{t('login.hero.heading')}</span>
          </h2>
          <p className="text-slate-500 text-lg mb-8 leading-relaxed">{t('login.hero.sub')}</p>
          <ul className="space-y-3">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-brand-500/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-brand-600" />
                </div>
                <span className="text-slate-600 text-sm">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
          <span className="pulse-dot" />
          {t('login.hero.badge')}
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-white">
        <div className="w-full max-w-md animate-fade-in-up">
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <img src="/logo.svg" alt="PolicyLens AI" className="w-8 h-8" />
            <span className="text-lg font-bold text-slate-800">{t('brand')}</span>
          </div>

          <h1 className="text-2xl font-bold text-slate-800 mb-1">{t('login.title')}</h1>
          <p className="text-slate-500 text-sm mb-8">{t('login.subtitle')}</p>

          <Alert message={error} onClose={() => setError('')} />

          <form onSubmit={handleSubmit} className="space-y-5 mt-4" noValidate>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('login.email')}
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  id="email" name="email" type="email" required autoComplete="email"
                  value={form.email} onChange={handleChange}
                  className="input-field pl-10"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('login.password')}
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  id="password" name="password" type={showPass ? 'text' : 'password'}
                  required autoComplete="current-password"
                  value={form.password} onChange={handleChange}
                  className="input-field pl-10 pr-12"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPass ? t('login.hide') : t('login.show')}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? <Spinner size="sm" /> : <ArrowRight className="w-4 h-4" />}
              {loading ? t('login.submitting') : t('login.submit')}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            {t('login.noAccount')}{' '}
            <Link to="/register" className="text-brand-600 hover:text-brand-700 font-semibold transition-colors">
              {t('login.createFree')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
