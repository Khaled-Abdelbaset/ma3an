import { t } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import {
  daysFromMask,
  habitScheduledOn,
  isEveryDay,
  normalizeMask,
} from '@/features/habits/schedule';

import { parseRemindAt, type ReminderTime } from './time';

export type ReminderHabit = {
  id: string;
  spaceId: string;
  title: string;
  remindAt: string | null;
  /** Weekday bitmask (`habits.days`); missing means every day. */
  days?: number | null;
  /** First local day the schedule counts from (`habits.days_from`). */
  daysFrom?: string | null;
};

/** When a planned notification fires. `daily` repeats forever; `date` fires once. */
export type PlannedTrigger =
  | { type: 'daily'; hour: number; minute: number }
  | { type: 'weekly'; weekday: number; hour: number; minute: number }
  | { type: 'date'; at: Date };

export type PlannedReminder = {
  /** Stable id, so the same plan always produces the same notifications. */
  identifier: string;
  habitId: string;
  spaceId: string;
  title: string;
  body: string;
  trigger: PlannedTrigger;
};

/** How many one-off days are scheduled for a habit already finished today (see below). */
export const OFFSET_DAYS = 7;

/** One-off days scheduled while a changed weekday schedule has not started yet. */
export const PENDING_SCHEDULE_DAYS = 14;

export type PlanInput = {
  habits: ReminderHabit[];
  /** Space title by space id; a habit whose space is missing gets no reminder (I left it). */
  spaceTitles: Record<string, string>;
  /** Habits I already finished today. */
  finishedToday: ReadonlySet<string>;
  now: Date;
};

/**
 * The notification text. It holds only the habit title and the space title, which every member
 * of the space already sees, and never a person's name, so nothing private can leak through
 * (nicknames are private to whoever set them).
 */
export function reminderText(
  habitTitle: string,
  spaceTitle: string,
): { title: string; body: string } {
  return {
    title: habitTitle,
    body: t('reminders.notificationBody', { space: spaceTitle }),
  };
}

function isAhead(time: ReminderTime, now: Date): boolean {
  return time.hour * 60 + time.minute > now.getHours() * 60 + now.getMinutes();
}

function dateAt(now: Date, offset: number, time: ReminderTime): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offset,
    time.hour,
    time.minute,
  );
}

/**
 * What to schedule on this phone. A habit repeats on its scheduled days only (every day by
 * default; chosen weekdays use one weekly reminder per day, P4). Two cases need one-off
 * reminders on exactly the due days instead, because a repeating one would be wrong:
 * - I already finished it today and its time is still ahead: today's reminder would be noise,
 *   so the next {@link OFFSET_DAYS} days are scheduled one by one, starting tomorrow.
 * - A weekday schedule that starts later (it counts from the next day): until then the habit
 *   still repeats every day, so the next {@link PENDING_SCHEDULE_DAYS} days are exact.
 * The next sync (app start, return to the app, any change) goes back to the repeating ones.
 * The reminder text is the same on every day: scheduling never changes the push text.
 */
export function buildReminderPlan(input: PlanInput): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  const today = toLocalDateString(input.now);
  for (const habit of input.habits) {
    const time = parseRemindAt(habit.remindAt);
    const spaceTitle = input.spaceTitles[habit.spaceId];
    if (!time || spaceTitle === undefined) continue;
    const text = reminderText(habit.title, spaceTitle);
    const base = { habitId: habit.id, spaceId: habit.spaceId, ...text };
    const schedule = { days: habit.days, days_from: habit.daysFrom };
    const everyDay = isEveryDay(habit.days);
    const pending = !everyDay && !!habit.daysFrom && habit.daysFrom > today;
    const finishedAhead = input.finishedToday.has(habit.id) && isAhead(time, input.now);

    if (finishedAhead || pending) {
      const first = finishedAhead ? 1 : isAhead(time, input.now) ? 0 : 1;
      const last = finishedAhead ? OFFSET_DAYS : PENDING_SCHEDULE_DAYS;
      for (let offset = first; offset <= last; offset++) {
        const at = dateAt(input.now, offset, time);
        if (!habitScheduledOn(schedule, toLocalDateString(at))) continue;
        plan.push({
          ...base,
          identifier: `habit:${habit.id}:${toLocalDateString(at)}`,
          trigger: { type: 'date', at },
        });
      }
    } else if (everyDay) {
      plan.push({
        ...base,
        identifier: `habit:${habit.id}`,
        trigger: { type: 'daily', hour: time.hour, minute: time.minute },
      });
    } else {
      for (const weekday of daysFromMask(normalizeMask(habit.days))) {
        plan.push({
          ...base,
          identifier: `habit:${habit.id}:w${weekday}`,
          // The phone numbers weekdays 1 (Sunday) to 7 (Saturday).
          trigger: { type: 'weekly', weekday: weekday + 1, hour: time.hour, minute: time.minute },
        });
      }
    }
  }
  return plan;
}
