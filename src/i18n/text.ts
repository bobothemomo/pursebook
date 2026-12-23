import type { LanguageCode } from './translations';
import { TEXTS } from './texts';

const DATE_LOCALES: Record<LanguageCode, string> = {
  en: 'en-US',
  tr: 'tr-TR',
  es: 'es-ES',
  fr: 'fr-FR',
  zh: 'zh-CN',
  hi: 'hi-IN',
};

const COLUMNS: LanguageCode[] = ['tr', 'es', 'fr', 'zh', 'hi'];

let current: LanguageCode = 'en';

/** Called by I18nProvider on every render, before its children read any text. */
export function setTextLanguage(lang: LanguageCode) {
  current = lang;
}

/** Locale for dates, so month names follow the app language and not the currency. */
export function dateLocale(): string {
  return DATE_LOCALES[current];
}

/** 45% in English, %45 in Turkish. */
export function percent(value: string | number): string {
  return current === 'tr' ? `%${value}` : `${value}%`;
}

/** Returns the text in the app language. {name} placeholders are filled from vars. */
export function tt(text: string, vars: Record<string, string | number | undefined> = {}): string {
  const template = TEXTS[text]?.[COLUMNS.indexOf(current)] || text;
  return template.replace(/\{(\w+)\}/g, (match, key) => String(vars[key] ?? match));
}
