import type { Language } from '@/i18n';

/** `YYYY-MM-DD` as a written date in the app's language. */
export function memoryDate(day: string, language: Language): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
