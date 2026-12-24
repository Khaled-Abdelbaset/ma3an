import { t } from '@/i18n';
import { formatNumber } from '@/lib/format';

import type { DateIcon, DateView } from './logic';
import type { IconName } from '@/components/ui';

export const ICON_NAME: Record<DateIcon, IconName> = {
  heart: 'heart',
  ring: 'ring',
  cake: 'cake-variant',
  plane: 'airplane',
  star: 'star',
};

/** "24/12/2026" in the app's digits; digit by digit, so a year gets no separator. */
export function shortDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  const digits = (value: number) => [...String(value)].map((d) => formatNumber(Number(d))).join('');
  return `${digits(date)}/${digits(month)}/${digits(year)}`;
}

/** The big line of a date: what there is to say about it today. */
export function headline(view: DateView): string {
  if (view.date.kind === 'together') return t('dates.daysTogether', { count: view.elapsed });
  if (view.isToday) return t('dates.today');
  if (view.passed) return t('dates.passed');
  return t('dates.daysLeft', { count: view.daysToNext ?? 0 });
}

/** What to say about a date on its own day. */
export function todayLine(view: DateView): string {
  if (view.date.kind === 'together') return headline(view);
  if (view.date.kind === 'anniversary' && view.years > 0) {
    return `${t('dates.anniversaryToday')} · ${t('dates.years', { count: view.years })}`;
  }
  return t('dates.countdownToday');
}

/** The quiet line under it. */
export function detail(view: DateView): string {
  if (view.date.kind === 'together') {
    if (view.milestone !== null) return t('dates.milestoneToday');
    return view.nextMilestone === null
      ? shortDay(view.date.date)
      : t('dates.nextMilestone', { n: view.nextMilestone });
  }
  if (view.date.kind === 'anniversary' && view.years > 0) {
    return `${t('dates.years', { count: view.years })} · ${shortDay(view.next ?? view.date.date)}`;
  }
  return shortDay(view.date.date);
}
