/**
 * What this phone schedules for the sit-down, like the special dates: three days before (confirm
 * or pick another day), on the day, and during the month while a promise of mine is open. The
 * text never holds anything either of them wrote except the sit-down's own title.
 */
import { addDays } from '@/features/dates/logic';
import { t } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import type { SitCycle, SitPromise } from './types';

const DAY_HOUR = 9;
const PROMISE_HOUR = 10;
const PROMISE_DAYS = [7, 14, 21] as const;

export type SitReminder = {
  identifier: string;
  title: string;
  body: string;
  trigger: { type: 'date'; at: Date };
  data: { spaceId: string; room: '1'; sitdown: '1' };
};

function at(day: string, hour: number): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, hour, 0);
}

export function buildSitReminders(input: {
  spaceId: string;
  userId: string;
  title: string | null;
  cycle: SitCycle | null;
  previous: SitCycle | null;
  promises: readonly SitPromise[];
  now: Date;
}): SitReminder[] {
  const { spaceId, userId, cycle, previous, promises, now } = input;
  const plan: SitReminder[] = [];
  const title = input.title || t('sit.title');
  const add = (identifier: string, body: string, when: Date) => {
    if (when <= now) return;
    plan.push({
      identifier,
      title,
      body,
      trigger: { type: 'date', at: when },
      data: { spaceId, room: '1', sitdown: '1' },
    });
  };

  if (cycle && !cycle.startedAt) {
    const day = cycle.plannedDay;
    add(
      `sit:${cycle.id}:${day}:confirm`,
      t('sit.reminder.confirm'),
      at(addDays(day, -3), DAY_HOUR),
    );
    add(`sit:${cycle.id}:${day}:day`, t('sit.reminder.day'), at(day, DAY_HOUR));
  }

  const mine = promises.some((p) => !p.doneAt && (p.ownerId === null || p.ownerId === userId));
  if (mine && previous?.endedAt) {
    const sat = toLocalDateString(new Date(previous.endedAt));
    for (const days of PROMISE_DAYS) {
      add(
        `sit:${previous.id}:promise:${days}`,
        t('sit.reminder.promise'),
        at(addDays(sat, days), PROMISE_HOUR),
      );
    }
  }
  return plan;
}
