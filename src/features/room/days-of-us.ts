import { firstTogether, yearsAndDays, type SpecialDate } from '@/features/dates/logic';
import { t } from '@/i18n';

export type TimeTogether = { years: number; days: number };

/** Whole years and days since the earliest "days together" date; null when there is none yet. */
export function timeTogether(dates: readonly SpecialDate[], today: string): TimeTogether | null {
  const first = firstTogether(dates)?.date;
  return first ? yearsAndDays(first, today) : null;
}

/** What the couple called the date `timeTogether` counts from; null when there is none. */
export function togetherName(dates: readonly SpecialDate[]): string | null {
  return firstTogether(dates)?.title.trim() || null;
}

/** "2 years and 40 days of us"; null when there is no "days together" date yet. */
export function daysOfUs(dates: readonly SpecialDate[], today: string): string | null {
  const time = timeTogether(dates, today);
  if (!time) return null;
  const { years, days } = time;
  if (years === 0 && days === 0) return t('roomHome.firstDay');
  const y = t('dates.years', { count: years });
  const d = t('roomHome.days', { count: days });
  if (years === 0) return t('roomHome.ofUs', { time: d });
  if (days === 0) return t('roomHome.ofUs', { time: y });
  return t('roomHome.yearsAndDays', { years: y, days: d });
}
