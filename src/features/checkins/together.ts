import { habitCountsFrom, habitCountsToday, type ScheduleLike } from '@/features/habits/schedule';
import { toLocalDateString } from '@/lib/date';

import type { HabitRow, MemberRow } from './types';

/** How many days of history the streak looks at. A longer streak shows as "capped". */
export const STREAK_WINDOW_DAYS = 60;

/** The only columns of a check-in the shared state needs. */
export type FinishRow = {
  habit_id: string;
  user_id: string;
  day: string;
  completed_at: string | null;
};

export type DaySummary = {
  day: string;
  /** Habits that count on this day (the mid-day rule and the repeat days applied). */
  counted: number;
  /** Counted habits that every counted member finished. */
  done: number;
};

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return toLocalDateString(new Date(y, m - 1, d + delta));
}

/** The `n` days ending at `today`, oldest first. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

/** A member counts from the day after they joined (MA3-16). */
export function memberCountsOn(joinedAt: string, day: string): boolean {
  return day >= habitCountsFrom(joinedAt);
}

type HabitLike = Pick<HabitRow, 'id' | 'created_at'> & ScheduleLike;
type MemberLike = Pick<MemberRow, 'user_id' | 'joined_at'>;

/**
 * Done together for one habit on one day, derived from each member's own row (never stored).
 * `null` when the habit does not count that day: it was added today, it is not scheduled that
 * weekday (P4), or no member counts yet.
 */
export function habitDoneTogether(
  habit: HabitLike,
  day: string,
  members: MemberLike[],
  finishes: FinishRow[],
): boolean | null {
  if (!habitCountsToday(habit, day)) return null;
  const counted = members.filter((m) => memberCountsOn(m.joined_at, day));
  if (counted.length === 0) return null;
  const finished = new Set(
    finishes
      .filter((c) => c.habit_id === habit.id && c.day === day && c.completed_at !== null)
      .map((c) => c.user_id),
  );
  return counted.every((m) => finished.has(m.user_id));
}

export type TogetherState = 'together' | 'waiting' | null;

/**
 * What the card shows for one habit today. `waiting` means every counted member finished but
 * someone joined today and does not count yet, so "done together" would be misleading (MA3-270).
 * The counting itself (streak, summaries) is unchanged.
 */
export function habitTogetherState(
  habit: HabitLike,
  day: string,
  members: MemberLike[],
  finishes: FinishRow[],
): TogetherState {
  if (habitDoneTogether(habit, day, members, finishes) !== true) return null;
  const anyNotCounted = members.some((m) => !memberCountsOn(m.joined_at, day));
  return anyNotCounted ? 'waiting' : 'together';
}

export function summarizeDay(
  day: string,
  habits: HabitLike[],
  members: MemberLike[],
  finishes: FinishRow[],
): DaySummary {
  let counted = 0;
  let done = 0;
  for (const habit of habits) {
    const result = habitDoneTogether(habit, day, members, finishes);
    if (result === null) continue;
    counted += 1;
    if (result) done += 1;
  }
  return { day, counted, done };
}

export const isAllDone = (s: DaySummary) => s.counted > 0 && s.done === s.counted;

/**
 * Consecutive days, ending today or yesterday, on which every counted habit was done together.
 * - Today unfinished does not break the streak (the day is not over); today finished adds one.
 * - A past day with unfinished habits breaks it. A past day with nothing counted is skipped.
 * - `summaries` must be ordered by day and end at today; older days than the window are unknown,
 *   so `capped` tells the UI the real streak may be longer.
 */
export function computeStreak(summaries: DaySummary[]): { streak: number; capped: boolean } {
  let streak = 0;
  for (let i = summaries.length - 1; i >= 0; i--) {
    const s = summaries[i];
    const isToday = i === summaries.length - 1;
    if (s.counted === 0) continue;
    if (isAllDone(s)) streak += 1;
    else if (!isToday) return { streak, capped: false };
  }
  return { streak, capped: streak > 0 && summaries.length > 0 };
}
