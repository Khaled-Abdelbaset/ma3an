import type { IconName } from '@/components/ui';
import { ICON_NAME, headline, todayLine } from '@/features/dates/format';
import { daysBetween, homeDates, type SpecialDate } from '@/features/dates/logic';
import { t } from '@/i18n';
import { formatClockTime } from '@/lib/date';

import type { Unread } from './menu/logic';

/** Two special days on one day still fit the card; more would crowd it. */
const MAX_CELEBRATIONS = 2;

export type Celebration = { id: string; icon: IconName; title: string; line: string };

/** `time` is the date's own `HH:MM`, when it was given one. */
function when(left: string, time: string | null): string {
  if (!time) return left;
  const [hours, minutes] = time.split(':').map(Number);
  return `${left} · ${formatClockTime(new Date(2000, 0, 1, hours, minutes))}`;
}

export type CardDates = {
  /** The special days that are today. */
  celebrations: Celebration[];
  /** "734 days of us"; null when a celebration already says the count. */
  days: string | null;
  /** The name of the date `days` counts from, and the icon chosen for it. */
  daysTitle: string | null;
  daysIcon: IconName | null;
  /** The name of the next date. */
  next: string | null;
  /** "12 days to go", with its time when it has one. It has its own line under the name. */
  nextWhen: string | null;
  /** The icon chosen for the next date. */
  nextIcon: IconName | null;
};

/**
 * What the Room card on home says about our dates. Home is outside the Room lock, so everything
 * here comes from `homeDates`: only the dates chosen to show on home.
 */
export function cardDates(dates: readonly SpecialDate[], today: string): CardDates {
  const home = homeDates(dates, today);
  const celebrations = home.today.slice(0, MAX_CELEBRATIONS).map((view) => ({
    id: view.date.id,
    icon: ICON_NAME[view.date.icon],
    title: view.date.title,
    line: todayLine(view),
  }));
  const { together, next } = home;
  // A milestone of that date already says the count, so it is not said twice.
  const counted = together && !celebrations.some((c) => c.id === together.id) ? together : null;
  const count = counted ? Math.max(0, daysBetween(counted.date, today)) : 0;
  return {
    celebrations,
    days: counted
      ? count === 0
        ? t('roomHome.firstDay')
        : t('roomCard.daysOfUs', { count })
      : null,
    daysTitle: counted?.title ?? null,
    daysIcon: counted ? ICON_NAME[counted.icon] : null,
    next: next?.date.title ?? null,
    nextWhen: next ? when(headline(next), next.date.time) : null,
    nextIcon: next ? ICON_NAME[next.date.icon] : null,
  };
}

/** `short` is what the pill says; `label` is what a screen reader hears. */
export type Mark = { kind: keyof Unread; icon: IconName; short: string; label: string };

/** One mark for each kind of new thing. They say what kind it is, never who sent it or what. */
export function cardMarks(unread: Unread): Mark[] {
  const all: Mark[] = [
    {
      kind: 'chat',
      icon: 'chat-outline',
      short: t('roomCard.pillChat'),
      label: t('roomCard.newChat'),
    },
    {
      kind: 'scheduled',
      icon: 'email-heart-outline',
      short: t('roomCard.pillScheduled'),
      label: t('roomCard.newScheduled'),
    },
    // A heart pressed into a wax seal; an envelope would look like the scheduled one.
    {
      kind: 'secret',
      icon: 'heart-circle',
      short: t('roomCard.pillSecret'),
      label: t('roomCard.newSecret'),
    },
  ];
  return all.filter((mark) => unread[mark.kind]);
}

/** The whole card in one sentence for a screen reader, in the order it is drawn. */
export function cardLabel(card: {
  title: string;
  dates: CardDates;
  status: string | null;
  marks: readonly Mark[];
}): string {
  const { celebrations, days, daysTitle, next, nextWhen } = card.dates;
  return [
    card.title,
    ...celebrations.flatMap((c) => [c.title, c.line]),
    days,
    daysTitle,
    next,
    nextWhen,
    card.status,
    ...card.marks.map((mark) => mark.label),
    t('roomCard.enter'),
  ]
    .filter(Boolean)
    .join('. ');
}
