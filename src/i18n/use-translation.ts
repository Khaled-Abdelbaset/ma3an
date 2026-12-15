import { formatNumberFor, getLanguage, isRTLLanguage, t, type MessageKey } from './core';
import type { Language, Params } from './types';

/**
 * `t`, the session language and the number formatter for components. The language is fixed for
 * the whole app session (it changes after a restart), so this needs no context or re-render.
 */
export function useTranslation(): {
  t: (key: MessageKey, params?: Params) => string;
  language: Language;
  isRTL: boolean;
  formatNumber: (value: number) => string;
} {
  const language = getLanguage();
  return {
    t,
    language,
    isRTL: isRTLLanguage(language),
    formatNumber: (value) => formatNumberFor(language, value),
  };
}
