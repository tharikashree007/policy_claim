import React, { createContext, useContext, useState, useCallback } from 'react';
import type { Language } from '@/types';
import type { TranslationKeys } from '@/i18n/en';
import { getTranslations } from '@/i18n';
import { storage } from '@/utils/storage';

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationKeys;
  isTamil: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(
    () => (storage.get<Language>('language') ?? 'en'),
  );

  const setLanguage = useCallback((lang: Language) => {
    storage.set('language', lang);
    setLanguageState(lang);
    // Update <html lang> attribute for accessibility
    document.documentElement.lang = lang === 'ta' ? 'ta' : 'en';
  }, []);

  const t = getTranslations(language);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, isTamil: language === 'ta' }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}

/** Shorthand hook — just returns the translation object */
export function useT(): TranslationKeys {
  return useLanguage().t;
}
