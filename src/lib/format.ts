import { formatNumberFor, getLanguage } from '@/i18n/core';

/** Numbers follow the app language: Arabic-Indic digits in Arabic (33 -> ٣٣), Latin in English. */
export function formatNumber(value: number): string {
  return formatNumberFor(getLanguage(), value);
}
