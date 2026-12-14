import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { LocaleCode, LocaleMeta, TranslationDict } from './types';
import { en } from './locales/en';
import { zhCN } from './locales/zh-CN';
import { zhTW } from './locales/zh-TW';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { de } from './locales/de';
import { pt } from './locales/pt';
import { ru } from './locales/ru';

export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'en', nativeName: 'English' },
  { code: 'zh-CN', nativeName: '简体中文' },
  { code: 'zh-TW', nativeName: '繁體中文' },
  { code: 'ja', nativeName: '日本語' },
  { code: 'ko', nativeName: '한국어' },
  { code: 'es', nativeName: 'Español' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'de', nativeName: 'Deutsch' },
  { code: 'pt', nativeName: 'Português' },
  { code: 'ru', nativeName: 'Русский' },
];

const DICTIONARIES: Record<LocaleCode, TranslationDict> = {
  en,
  'zh-CN': zhCN,
  'zh-TW': zhTW,
  ja,
  ko,
  es,
  fr,
  de,
  pt,
  ru,
};

const LANG_STORAGE_KEY = 'repopulse_lang_pref_v1';

export type LocalePreference = 'auto' | LocaleCode;

export function matchBrowserLocale(candidates?: readonly string[]): LocaleCode {
  const list =
    candidates ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
      : ['en']);

  for (const raw of list) {
    const tag = raw.toLowerCase();
    if (tag.startsWith('zh')) {
      if (tag.includes('tw') || tag.includes('hk') || tag.includes('mo') || tag.includes('hant')) {
        return 'zh-TW';
      }
      return 'zh-CN';
    }
    const base = tag.split('-')[0];
    const matched = SUPPORTED_LOCALES.find((l) => l.code.toLowerCase() === base);
    if (matched) return matched.code;
  }

  return 'en';
}

function readStoredPreference(): LocalePreference {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'auto') return 'auto';
    if (saved && SUPPORTED_LOCALES.some((l) => l.code === saved)) {
      return saved as LocaleCode;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

export interface I18nContextValue {
  preference: LocalePreference;
  locale: LocaleCode;
  setPreference: (pref: LocalePreference) => void;
  t: (key: keyof TranslationDict, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<LocalePreference>(() =>
    readStoredPreference(),
  );

  const locale = useMemo<LocaleCode>(
    () => (preference === 'auto' ? matchBrowserLocale() : preference),
    [preference],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setPreference = (pref: LocalePreference) => {
    setPreferenceState(pref);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, pref);
    } catch {
      // ignore
    }
  };

  const value = useMemo<I18nContextValue>(() => {
    const dict = DICTIONARIES[locale] ?? en;
    const t = (key: keyof TranslationDict, vars?: Record<string, string | number>): string => {
      let template = dict[key] ?? en[key] ?? key;
      if (vars) {
        for (const [varName, varVal] of Object.entries(vars)) {
          template = template.replaceAll(`{${varName}}`, String(varVal));
        }
      }
      return template;
    };
    return { preference, locale, setPreference, t };
  }, [preference, locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
