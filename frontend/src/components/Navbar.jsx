import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { LogOut, Settings, MessageSquare, UploadCloud, ChevronDown, Globe } from 'lucide-react'
import { useState } from 'react'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [dropOpen, setDropOpen] = useState(false)
  const { lang, switchLang, t } = useLanguage()

  const navLinks = [
    { to: '/chat',   label: t('nav.chat'),     icon: MessageSquare },
    { to: '/upload', label: t('nav.upload'),   icon: UploadCloud },
    { to: '/config', label: t('nav.settings'), icon: Settings },
  ]

  const handleLogout = async () => {
    setDropOpen(false)
    await logout()
    navigate('/login')
  }

  const initials = user?.email?.[0]?.toUpperCase() || '?'

  return (
    <header className="glass border-b border-slate-200/80 sticky top-0 z-30 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">

        {/* Brand */}
        <Link to="/chat" className="flex items-center gap-2.5 flex-shrink-0">
          <img src="/logo.svg" alt="PolicyLens AI" className="w-8 h-8" />
          <span className="font-bold text-slate-800 text-base hidden sm:block">PolicyLens <span className="text-gradient">AI</span></span>
        </Link>

        {/* Nav */}
        {user && (
          <nav className="flex items-center gap-1">
            {navLinks.map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                    active
                      ? 'bg-brand-50 text-brand-600'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:block">{label}</span>
                </Link>
              )
            })}
          </nav>
        )}

        <div className="flex items-center gap-2">
          {/* Language switcher */}
          <div className="flex items-center gap-1.5 bg-slate-100 rounded-lg px-2 py-1 text-xs font-medium">
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <button
              onClick={() => switchLang('en')}
              className={`px-1.5 py-0.5 rounded transition-colors ${lang === 'en' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              EN
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={() => switchLang('ta')}
              className={`px-1.5 py-0.5 rounded transition-colors ${lang === 'ta' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              தமிழ்
            </button>
          </div>

          {/* User dropdown */}
          {user && (
            <div className="relative">
              <button
                onClick={() => setDropOpen(!dropOpen)}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-brand-500 to-violet-600 flex items-center justify-center text-white text-xs font-bold">
                  {initials}
                </div>
                <span className="text-sm text-slate-600 hidden sm:block max-w-[120px] truncate">{user.email}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${dropOpen ? 'rotate-180' : ''}`} />
              </button>

              {dropOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setDropOpen(false)} />
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-20 animate-fade-in-up">
                    <div className="px-3 py-2 border-b border-slate-100 mb-1">
                      <p className="text-xs font-semibold text-slate-800 truncate">{user.email}</p>
                      <p className="text-xs text-slate-400">{t('nav.signedIn')}</p>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      {t('nav.signOut')}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
