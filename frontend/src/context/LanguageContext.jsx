import { createContext, useContext, useState, useCallback } from 'react'
import en from '../locales/en.json'
import ta from '../locales/ta.json'

const LOCALES = { en, ta }
const STORAGE_KEY = 'policylens_lang'

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(
    () => localStorage.getItem(STORAGE_KEY) || 'en'
  )

  const switchLang = useCallback((l) => {
    localStorage.setItem(STORAGE_KEY, l)
    setLang(l)
  }, [])

  // Dot-notation key resolver: t('chat.title')
  const t = useCallback(
    (key) => {
      const parts = key.split('.')
      let val = LOCALES[lang]
      for (const p of parts) {
        if (val == null) return key
        val = val[p]
      }
      return val ?? key
    },
    [lang]
  )

  return (
    <LanguageContext.Provider value={{ lang, switchLang, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export const useLanguage = () => useContext(LanguageContext)
