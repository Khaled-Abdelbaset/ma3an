import { t } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import { parseRemindAt, type ReminderTime } from './time';

export type ReminderHabit = {
  id: string;
  spaceId: string;
  title: string;
  remindAt: string | null;
};

/** When a planned notification fires. `daily` repeats forever; `date` fires once. */
export type PlannedTrigger =
  { type: 'daily'; hour: number; minute: number } | { type: 'date'; at: Date };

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

/**
 * What to schedule on this phone. A habit repeats every day, except when I already finished it
 * today and its time is still ahead: then today's reminder would be noise, so the next
 * {@link OFFSET_DAYS} days are scheduled one by one, starting tomorrow. The next sync (app
 * start, return to the app, any change) goes back to the repeating one.
 */
export function buildReminderPlan(input: PlanInput): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  for (const habit of input.habits) {
    const time = parseRemindAt(habit.remindAt);
    const spaceTitle = input.spaceTitles[habit.spaceId];
    if (!time || spaceTitle === undefined) continue;
    const text = reminderText(habit.title, spaceTitle);
    const base = { habitId: habit.id, spaceId: habit.spaceId, ...text };

    if (input.finishedToday.has(habit.id) && isAhead(time, input.now)) {
      for (let offset = 1; offset <= OFFSET_DAYS; offset++) {
        const at = new Date(
          input.now.getFullYear(),
          input.now.getMonth(),
          input.now.getDate() + offset,
          time.hour,
          time.minute,
        );
        plan.push({
          ...base,
          identifier: `habit:${habit.id}:${toLocalDateString(at)}`,
          trigger: { type: 'date', at },
        });
      }
    } else {
      plan.push({
        ...base,
        identifier: `habit:${habit.id}`,
        trigger: { type: 'daily', hour: time.hour, minute: time.minute },
      });
    }
  }
  return plan;
}
