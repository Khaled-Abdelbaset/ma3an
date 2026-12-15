import { DEFAULT_LANGUAGE, type Language, type MessageValue, type Params } from './types';
import { ar } from './ar';
import { en } from './en';

export type MessageKey = keyof typeof ar;

const catalogues: Record<Language, Record<MessageKey, MessageValue>> = { ar, en };

/**
 * The language of this app session. It is set once at startup from the saved choice (see
 * `storage.ts`) and does not change while the app runs: direction only changes after a restart,
 * so text and layout always agree.
 */
let current: Language = DEFAULT_LANGUAGE;

export function getLanguage(): Language {
  return current;
}

export function setActiveLanguage(language: Language) {
  current = language;
}

export function isRTLLanguage(language: Language = current): boolean {
  return language === 'ar';
}

/** Digits follow the language: Arabic-Indic in Arabic (33 -> ٣٣), Latin in English. */
export function formatNumberFor(language: Language, value: number): string {
  return value.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US');
}

/** CLDR plural category of `n` in `language`. Own rules, so no `Intl.PluralRules` is needed. */
export function pluralCategory(
  language: Language,
  n: number,
): 'zero' | 'one' | 'two' | 'few' | 'many' | 'other' {
  const whole = Math.abs(n);
  if (language === 'en') return whole === 1 ? 'one' : 'other';
  if (whole === 0) return 'zero';
  if (whole === 1) return 'one';
  if (whole === 2) return 'two';
  if (!Number.isInteger(whole)) return 'other';
  const lastTwo = whole % 100;
  if (lastTwo >= 3 && lastTwo <= 10) return 'few';
  if (lastTwo >= 11) return 'many';
  return 'other';
}

function interpolate(language: Language, template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (!(name in params)) return match;
    const value = params[name];
    return typeof value === 'number' ? formatNumberFor(language, value) : value;
  });
}

/** Looks up `key` in `language`, picks the plural form from `params.count`, fills `{name}` slots. */
export function translate(language: Language, key: MessageKey, params: Params = {}): string {
  const value = catalogues[language][key];
  let template: string;
  if (typeof value === 'string') {
    template = value;
  } else {
    const count = typeof params.count === 'number' ? params.count : 0;
    template = value[pluralCategory(language, count)] ?? value.other;
  }
  return interpolate(language, template, params);
}

/** Translates into the app session's language. Safe to call outside React (errors, validation). */
export function t(key: MessageKey, params?: Params): string {
  return translate(current, key, params);
}

/** The catalogues, for tests. */
export function getCatalogue(language: Language) {
  return catalogues[language];
}
