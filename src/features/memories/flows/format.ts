import type { IconName } from '@/components/ui';
import { t, type MessageKey } from '@/i18n';
import { formatClockTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';

import type { MemoryKind } from '../types';

export const KIND_ICON: Record<MemoryKind, IconName> = {
  moment: 'star-four-points',
  date: 'glass-cocktail',
  trip: 'airplane',
  visit: 'home-heart',
  anniversary: 'cake-variant',
  letter: 'email-heart-outline',
};

/** A year has no thousands separator. */
export function yearText(year: number): string {
  return formatNumber(year).replace(/[,٬]/g, '');
}

export function monthName(month: number): string {
  return t(`moods.month.${month}` as MessageKey);
}

/** "25 December 2026", in the app's digits. */
export function longDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return `${formatNumber(date)} ${monthName(month)} ${yearText(year)}`;
}

/** A memory's `HH:MM` on the clock the person uses. */
export function clockText(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  return formatClockTime(new Date(2000, 0, 1, hours, minutes));
}
