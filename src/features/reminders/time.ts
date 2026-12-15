import { formatClockTime } from '@/lib/date';

/** A reminder time of day, in the phone's local time. */
export type ReminderTime = { hour: number; minute: number };

/** Minutes move in steps of 5 so the picker needs few taps. */
export const MINUTE_STEP = 5;

export const DEFAULT_REMINDER: ReminderTime = { hour: 9, minute: 0 };

/** Quick choices shown as chips above the hour/minute steppers. */
export const REMINDER_PRESETS: readonly ReminderTime[] = [
  { hour: 6, minute: 0 },
  { hour: 9, minute: 0 },
  { hour: 13, minute: 0 },
  { hour: 18, minute: 0 },
  { hour: 21, minute: 0 },
];

/**
 * Reads `habits.remind_at` (a Postgres `time`: "HH:MM" or "HH:MM:SS"). Returns null for no
 * reminder or a value that is not a valid time of day.
 */
export function parseRemindAt(value: string | null | undefined): ReminderTime | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/** The value stored in `habits.remind_at`; seconds are always zero. */
export function toRemindAt(time: ReminderTime | null): string | null {
  if (!time) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(time.hour)}:${pad(time.minute)}:00`;
}

/** Hour goes round the clock: 23 + 1 is 0. */
export function stepHour(time: ReminderTime, delta: number): ReminderTime {
  return { ...time, hour: (((time.hour + delta) % 24) + 24) % 24 };
}

/** Minutes go round in steps of 5; the hour is left alone so the two steppers stay independent. */
export function stepMinute(time: ReminderTime, delta: number): ReminderTime {
  const snapped = Math.round(time.minute / MINUTE_STEP) * MINUTE_STEP;
  const next = (((snapped + delta * MINUTE_STEP) % 60) + 60) % 60;
  return { ...time, minute: next };
}

export function sameTime(a: ReminderTime | null, b: ReminderTime | null): boolean {
  if (!a || !b) return a === b;
  return a.hour === b.hour && a.minute === b.minute;
}

/** "9:00 ص" / "9:00 AM", following the app language. */
export function formatReminderTime(time: ReminderTime): string {
  return formatClockTime(new Date(2000, 0, 1, time.hour, time.minute));
}
