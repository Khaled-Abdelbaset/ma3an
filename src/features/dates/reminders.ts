import { t } from '@/i18n';

import { MILESTONES, addDays, nextAnniversary, type SpecialDate } from './logic';

/** CP3: what this phone schedules for the special dates, at this local hour of the day. */
export const REMINDER_HOUR = 9;
/** Android allows a few hundred alarms per app; habits need most of them. */
export const MAX_DATE_REMINDERS = 64;

export type DateReminder = {
  identifier: string;
  title: string;
  body: string;
  trigger: { type: 'date'; at: Date };
  /** `room` + `date` route a tap to the dates screen, behind the Room lock. */
  data: { spaceId: string; room: '1'; date: '1' };
};

type Occurrence = { day: string; milestone: number | null };

/**
 * The coming days of one date: two of each repeating kind, so a phone that is not opened for a
 * while (more than a year, or past a milestone) still has the one after.
 */
function occurrences(date: SpecialDate, today: string): Occurrence[] {
  if (date.kind === 'countdown') {
    return date.date >= today ? [{ day: date.date, milestone: null }] : [];
  }
  if (date.kind === 'anniversary') {
    const first = nextAnniversary(date.date, today);
    const second = nextAnniversary(date.date, addDays(first, 1));
    return [first, second].map((day) => ({ day, milestone: null }));
  }
  return MILESTONES.map((milestone) => ({ day: addDays(date.date, milestone), milestone }))
    .filter((o) => o.day >= today)
    .slice(0, 2);
}

function body(offset: number, milestone: number | null): string {
  if (milestone === null) {
    return offset === 0 ? t('dates.reminderToday') : t('dates.reminderBefore', { count: offset });
  }
  return offset === 0
    ? t('dates.reminderMilestoneToday', { count: milestone })
    : t('dates.reminderMilestoneBefore', { count: offset, n: milestone });
}

function localDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, REMINDER_HOUR, 0);
}

/**
 * The one-off reminders still ahead of `now`, soonest first. The text holds the date's title, which
 * both partners wrote and see, and never the day itself.
 */
export function buildDateReminders(
  dates: readonly SpecialDate[],
  today: string,
  now: Date,
): DateReminder[] {
  const plan: DateReminder[] = [];
  for (const date of dates) {
    for (const { day, milestone } of occurrences(date, today)) {
      for (const offset of date.offsets) {
        const at = localDate(addDays(day, -offset));
        if (at <= now) continue;
        plan.push({
          identifier: `date:${date.id}:${day}:${offset}`,
          title: date.title,
          body: body(offset, milestone),
          trigger: { type: 'date', at },
          data: { spaceId: date.spaceId, room: '1', date: '1' },
        });
      }
    }
  }
  return plan
    .sort((a, b) => a.trigger.at.getTime() - b.trigger.at.getTime())
    .slice(0, MAX_DATE_REMINDERS);
}
