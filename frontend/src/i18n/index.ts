import en from './en';
import ta from './ta';
import type { Language } from '@/types';

export const translations = { en, ta } as const;

export type { TranslationKeys } from './en';
export { en, ta };

export function getTranslations(lang: Language) {
  return translations[lang] ?? translations.en;
}
