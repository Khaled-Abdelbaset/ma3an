import { yearsAndDays, type SpecialDate } from '@/features/dates/logic';
import { t } from '@/i18n';

/**
 * "2 years and 40 days of us", from the earliest "days together" date; null when there is none
 * yet.
 */
export function daysOfUs(dates: readonly SpecialDate[], today: string): string | null {
  const first = dates
    .filter((date) => date.kind === 'together')
    .map((date) => date.date)
    .sort()[0];
  if (!first) return null;
  const { years, days } = yearsAndDays(first, today);
  if (years === 0 && days === 0) return t('roomHome.firstDay');
  const y = t('dates.years', { count: years });
  const d = t('roomHome.days', { count: days });
  if (years === 0) return t('roomHome.ofUs', { time: d });
  if (days === 0) return t('roomHome.ofUs', { time: y });
  return t('roomHome.yearsAndDays', { years: y, days: d });
}
