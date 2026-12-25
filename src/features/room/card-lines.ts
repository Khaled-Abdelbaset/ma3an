import type { IconName } from '@/components/ui';
import { ICON_NAME, headline, todayLine } from '@/features/dates/format';
import { daysBetween, homeDates, type SpecialDate } from '@/features/dates/logic';
import { t } from '@/i18n';

import type { Unread } from './menu/logic';

/** Two special days on one day still fit the card; more would crowd it. */
const MAX_CELEBRATIONS = 2;

export type Celebration = { id: string; icon: IconName; title: string; line: string };

export type CardDates = {
  /** The special days that are today. */
  celebrations: Celebration[];
  /** "734 days of us"; null when a celebration already says the count. */
  days: string | null;
  /** The name of the date `days` counts from, and the icon chosen for it. */
  daysTitle: string | null;
  daysIcon: IconName | null;
  /** "12 days to go · Our trip". The time comes first, so a long name never hides it. */
  next: string | null;
  /** The icon chosen for the date `next` names. */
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
    next: next ? t('roomCard.next', { left: headline(next), title: next.date.title }) : null,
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
  const { celebrations, days, daysTitle, next } = card.dates;
  return [
    card.title,
    ...celebrations.flatMap((c) => [c.title, c.line]),
    days,
    daysTitle,
    next,
    card.status,
    ...card.marks.map((mark) => mark.label),
    t('roomCard.enter'),
  ]
    .filter(Boolean)
    .join('. ');
}
