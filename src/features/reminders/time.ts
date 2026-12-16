import { formatClockTime } from '@/lib/date';
import type { ClockFormat } from '@/lib/time-format';
import { normalizeDigits } from '@/features/habits/validation';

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

/** "9:00 ص" / "9:00 AM", or "09:00" on a 24-hour clock; follows the app language and clock. */
export function formatReminderTime(time: ReminderTime, clock?: ClockFormat): string {
  return formatClockTime(new Date(2000, 0, 1, time.hour, time.minute), clock);
}

/** A typed number (Arabic or Latin digits) within `min..max`, or null when it is not one. */
export function parseTimePart(text: string, min: number, max: number): number | null {
  const clean = normalizeDigits(text);
  if (!/^\d{1,2}$/.test(clean)) return null;
  const value = Number(clean);
  return value >= min && value <= max ? value : null;
}

/** Sets the minute to any typed value 0..59 (the steppers still move by 5). */
export function withMinute(time: ReminderTime, minute: number): ReminderTime {
  return { ...time, minute: Math.min(59, Math.max(0, Math.round(minute))) };
}

/** The hour as shown on a 12-hour clock: 0 and 12 are "12", with a PM flag. */
export function to12Hour(hour: number): { hour12: number; pm: boolean } {
  return { hour12: hour % 12 === 0 ? 12 : hour % 12, pm: hour >= 12 };
}

/** Back from a 12-hour reading (1..12 and AM/PM) to 0..23. */
export function from12Hour(hour12: number, pm: boolean): number {
  return (hour12 % 12) + (pm ? 12 : 0);
}

/** Moves between AM and PM by flipping 12 hours. */
export function togglePeriod(time: ReminderTime): ReminderTime {
  return { ...time, hour: (time.hour + 12) % 24 };
}
