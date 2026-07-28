import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import Alert from '../components/Alert'
import Spinner from '../components/Spinner'
import { Mail, Lock, User, ArrowRight, Shield } from 'lucide-react'

export default function RegisterPage() {
  const { register, loading } = useAuth()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [form, setForm] = useState({ email: '', password: '', fullName: '' })
  const [error, setError] = useState('')
  const [showPass, setShowPass] = useState(false)

  const steps = t('register.steps')

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password.length < 8) { setError(t('register.passwordError')); return }
    const result = await register(form.email, form.password, form.fullName || undefined)
    if (result.success) navigate('/chat')
    else setError(result.message)
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-mesh flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-96 h-96 bg-violet-200/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-brand-200/20 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center gap-3 relative z-10">
          <img src="/logo.svg" alt="PolicyLens AI" className="w-10 h-10" />
          <span className="text-xl font-bold text-slate-800">{t('brand')}</span>
        </div>

        <div className="relative z-10">
          <h2 className="text-4xl font-extrabold text-slate-800 leading-tight mb-4">
            <span className="text-gradient">{t('register.hero.heading')}</span>
          </h2>
          <p className="text-slate-500 mb-10 leading-relaxed">{t('register.hero.sub')}</p>
          <ol className="space-y-4">
            {Array.isArray(steps) && steps.map((step, i) => (
              <li key={step} className="flex items-center gap-4">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-violet-600 flex items-center justify-center text-white text-sm font-bold flex-shrink-0 shadow-glow">
                  {i + 1}
                </div>
                <span className="text-slate-700 font-medium">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
          <Shield className="w-3.5 h-3.5" />
          {t('register.hero.badge')}
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-white">
        <div className="w-full max-w-md animate-fade-in-up">
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <img src="/logo.svg" alt="PolicyLens AI" className="w-8 h-8" />
            <span className="text-lg font-bold text-slate-800">{t('brand')}</span>
          </div>

          <h1 className="text-2xl font-bold text-slate-800 mb-1">{t('register.title')}</h1>
          <p className="text-slate-500 text-sm mb-8">{t('register.subtitle')}</p>

          <Alert message={error} onClose={() => setError('')} />

          <form onSubmit={handleSubmit} className="space-y-5 mt-4" noValidate>
            <div>
              <label htmlFor="fullName" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('register.fullName')} <span className="text-slate-400 font-normal">{t('register.fullNameOptional')}</span>
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  id="fullName" name="fullName" type="text" autoComplete="name"
                  value={form.fullName} onChange={handleChange}
                  className="input-field pl-10"
                  placeholder="Jane Doe"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('register.email')}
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
                {t('register.password')} <span className="text-slate-400 font-normal">{t('register.passwordHint')}</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  id="password" name="password" type={showPass ? 'text' : 'password'}
                  required autoComplete="new-password"
                  value={form.password} onChange={handleChange}
                  className="input-field pl-10 pr-12"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPass ? t('register.hide') : t('register.show')}
                </button>
              </div>
              {form.password && (
                <div className="mt-2 flex gap-1">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${
                      form.password.length > i * 2 + 2
                        ? form.password.length >= 12 ? 'bg-green-400' : form.password.length >= 8 ? 'bg-yellow-400' : 'bg-red-400'
                        : 'bg-slate-200'
                    }`} />
                  ))}
                </div>
              )}
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? <Spinner size="sm" /> : <ArrowRight className="w-4 h-4" />}
              {loading ? t('register.submitting') : t('register.submit')}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            {t('register.hasAccount')}{' '}
            <Link to="/login" className="text-brand-600 hover:text-brand-700 font-semibold transition-colors">
              {t('register.signIn')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
