/**
 * What this phone schedules for the year-end: gentle nudges while adding is open, the reveal and
 * the midnight surprise. They are the phone's own notifications, so they need no server at the
 * moment they ring. The text says nothing anyone wrote and nothing about the other person's.
 */
import { t, type MessageKey } from '@/i18n';

import { progressOf } from './logic';
import type { YearItem, YearWindow } from './types';

const HOUR = 3_600_000;

/** Hours before the reveal (31 Dec 23:00): 20 Dec, 26 Dec, 29 Dec at 19:00, and 31 Dec at 19:00. */
const NUDGES = [
  { key: 'start', before: 11 * 24 + 4 },
  { key: 'middle', before: 5 * 24 + 4 },
  { key: 'soon', before: 2 * 24 + 4 },
  { key: 'last', before: 4 },
] as const;

export type YearReminder = {
  identifier: string;
  title: string;
  body: string;
  trigger: { type: 'date'; at: Date };
  data: { spaceId: string; room: '1'; yearend: '1'; year?: string; midnight?: '1' };
};

export function buildYearReminders(input: {
  spaceId: string;
  window: YearWindow;
  items: readonly YearItem[];
  now: Date;
}): YearReminder[] {
  const { spaceId, window, items, now } = input;
  const plan: YearReminder[] = [];
  const add = (key: string, body: MessageKey, at: number, midnight = false) => {
    if (at <= now.getTime()) return;
    plan.push({
      identifier: `year:${window.year}:${spaceId}:${key}`,
      title: t('year.title'),
      body: t(body),
      trigger: { type: 'date', at: new Date(at) },
      data: {
        spaceId,
        room: '1',
        yearend: '1',
        // The new year has begun when this one is tapped, so it says which year it closes.
        ...(midnight ? { midnight: '1', year: String(window.year) } : null),
      },
    });
  };

  const reveal = Date.parse(window.revealAt);
  const progress = progressOf(items, window.year);
  // Nothing left to ask of someone who added everything.
  if (progress.done < progress.total) {
    for (const nudge of NUDGES) {
      const body =
        nudge.key === 'start' && progress.done === 0
          ? 'year.remind.start'
          : !progress.letter
            ? 'year.remind.letter'
            : 'year.remind.more';
      add(
        nudge.key,
        nudge.key === 'last' ? 'year.remind.last' : body,
        reveal - nudge.before * HOUR,
      );
    }
  }
  add('reveal', 'year.remind.reveal', reveal);
  add('midnight', 'year.remind.midnight', Date.parse(window.midnightAt), true);
  return plan;
}
