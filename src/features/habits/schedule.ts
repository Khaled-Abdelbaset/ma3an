import { toLocalDateString } from '@/lib/date';

/**
 * Mid-day rule (MA3-16): a habit added today counts toward "done together" and the streak
 * from the next day. Returns the first local day (`YYYY-MM-DD`) on which it counts.
 * `createdAt` is the habit's `created_at` timestamp; the day is the phone's local day.
 */
export function habitCountsFrom(createdAt: string | Date): string {
  const created = typeof createdAt === 'string' ? new Date(createdAt) : createdAt;
  const next = new Date(created.getFullYear(), created.getMonth(), created.getDate() + 1);
  return toLocalDateString(next);
}

export function habitCountsOn(createdAt: string | Date, day: string): boolean {
  return day >= habitCountsFrom(createdAt);
}

// --- Repeat days (P4, MA3-40) ---------------------------------------------------------------

/** Weekdays use JavaScript's numbering: 0 = Sunday ... 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** Every day: all seven bits set. It is the database default, so old habits are unchanged. */
export const EVERY_DAY = 127;

/** The part of a habit that says when it repeats (both columns are optional in old data). */
export type ScheduleLike = { days?: number | null; days_from?: string | null };

/** Bitmask from a list of weekdays (duplicates and out-of-range values are ignored). */
export function maskFromDays(days: readonly number[]): number {
  return days.reduce(
    (mask, day) => (Number.isInteger(day) && day >= 0 && day <= 6 ? mask | (1 << day) : mask),
    0,
  );
}

/** The weekdays in a bitmask, Sunday first. */
export function daysFromMask(mask: number): Weekday[] {
  return WEEKDAYS.filter((day) => (mask & (1 << day)) !== 0);
}

/** A stored mask, or every day when it is missing or not a valid 1..127 mask. */
export function normalizeMask(mask: number | null | undefined): number {
  return typeof mask === 'number' && Number.isInteger(mask) && mask >= 1 && mask <= EVERY_DAY
    ? mask
    : EVERY_DAY;
}

export function isEveryDay(mask: number | null | undefined): boolean {
  return normalizeMask(mask) === EVERY_DAY;
}

/** Weekday (0 = Sunday) of a `YYYY-MM-DD` day, in local calendar terms. */
export function weekdayOfDay(day: string): Weekday {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() as Weekday;
}

/** Toggles one weekday in a mask but never leaves it empty: a habit repeats on at least one day. */
export function toggleDay(mask: number, day: Weekday): number {
  const next = mask ^ (1 << day);
  return next === 0 ? mask : next;
}

/**
 * Whether the habit is due on `day`. Before `days_from` the schedule did not apply yet, so the
 * habit counts as every day (a new or changed schedule counts from the next day, REQUIREMENTS).
 */
export function habitScheduledOn(habit: ScheduleLike, day: string): boolean {
  if (habit.days_from && day < habit.days_from) return true;
  return (normalizeMask(habit.days) & (1 << weekdayOfDay(day))) !== 0;
}

/**
 * Whether the habit counts for "done together", the streak and the progress on `day`: it must
 * have passed its first day (MA3-16) and be scheduled that day. An unscheduled day is simply
 * not counted, so it never breaks the streak.
 */
export function habitCountsToday(
  habit: ScheduleLike & { created_at: string | Date },
  day: string,
): boolean {
  return habitCountsOn(habit.created_at, day) && habitScheduledOn(habit, day);
}

/** The habits due on `day`, in their order. */
export function dueHabits<T extends ScheduleLike>(habits: readonly T[], day: string): T[] {
  return habits.filter((habit) => habitScheduledOn(habit, day));
}

/**
 * What to store when saving: a changed schedule starts tomorrow, an unchanged one keeps its
 * start day. A new habit needs no start day (it already counts from the day after creation).
 */
export function scheduleToStore(
  mask: number,
  previous: ScheduleLike | null,
  today: string,
): { days: number; days_from: string | null } {
  const days = normalizeMask(mask);
  if (!previous) return { days, days_from: null };
  if (days === normalizeMask(previous.days)) {
    return { days, days_from: previous.days_from ?? null };
  }
  const [y, m, d] = today.split('-').map(Number);
  return { days, days_from: toLocalDateString(new Date(y, m - 1, d + 1)) };
}
