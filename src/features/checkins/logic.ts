import { t } from '@/i18n';
import { compareHabits, compareSections } from '@/features/sections/logic';

import type { CheckinRow, HabitRow, MemberRow, SectionRow } from './types';

/** Mirrors the clamp inside `bump_checkin()`; the server stays the authority. */
export function clampCount(count: number, target: number): number {
  return Math.min(Math.max(count, 0), target);
}

/** One tap on a Check habit: finish it, or undo it when it is already finished. */
export function toggleDelta(count: number): 1 | -1 {
  return count >= 1 ? -1 : 1;
}

export function findCheckin(
  checkins: CheckinRow[],
  habitId: string,
  userId: string,
): CheckinRow | undefined {
  return checkins.find((c) => c.habit_id === habitId && c.user_id === userId);
}

/**
 * The row I expect the server to return after `bump_checkin`, used for instant feedback.
 * `completed_at` is set when the count reaches the target and cleared when it drops, as in SQL.
 */
export function applyDelta(
  list: CheckinRow[],
  habit: Pick<HabitRow, 'id' | 'target'>,
  userId: string,
  day: string,
  delta: number,
  now: Date = new Date(),
): CheckinRow[] {
  const existing = findCheckin(list, habit.id, userId);
  const count = clampCount((existing?.count ?? 0) + delta, habit.target);
  const finished = count >= habit.target;
  const next: CheckinRow = {
    habit_id: habit.id,
    user_id: userId,
    day,
    count,
    completed_at: finished ? (existing?.completed_at ?? now.toISOString()) : null,
    updated_at: now.toISOString(),
  };
  return existing ? list.map((c) => (c === existing ? next : c)) : [...list, next];
}

/** Inserts or replaces one row (a server answer or a Realtime event). */
export function upsertCheckin(list: CheckinRow[], row: CheckinRow): CheckinRow[] {
  const index = list.findIndex((c) => c.habit_id === row.habit_id && c.user_id === row.user_id);
  if (index === -1) return [...list, row];
  return list.map((c, i) => (i === index ? row : c));
}

/**
 * Puts my row back to what it was before a failed tap (or removes it when there was none). The
 * caller then refetches, so this only keeps the screen honest until the server's answer arrives.
 */
export function rollbackCheckin(
  list: CheckinRow[],
  habitId: string,
  userId: string,
  previous: CheckinRow | undefined,
): CheckinRow[] {
  const without = removeCheckin(list, habitId, userId);
  return previous ? upsertCheckin(without, previous) : without;
}

export function removeCheckin(list: CheckinRow[], habitId: string, userId: string): CheckinRow[] {
  return list.filter((c) => !(c.habit_id === habitId && c.user_id === userId));
}

export type SectionGroup = { section: SectionRow; habits: HabitRow[] };

/** Sections in order, each with its habits in order. Empty sections are dropped. */
export function groupBySection(sections: SectionRow[], habits: HabitRow[]): SectionGroup[] {
  return [...sections]
    .sort(compareSections)
    .map((section) => ({
      section,
      habits: habits.filter((h) => h.section_id === section.id).sort(compareHabits),
    }))
    .filter((group) => group.habits.length > 0);
}

/** How many members have finished a habit today, out of all members. */
export function membersDone(
  habitId: string,
  members: Pick<MemberRow, 'user_id'>[],
  checkins: CheckinRow[],
): { done: number; total: number } {
  const finished = new Set(
    checkins.filter((c) => c.habit_id === habitId && c.completed_at !== null).map((c) => c.user_id),
  );
  return { done: members.filter((m) => finished.has(m.user_id)).length, total: members.length };
}

/** Message (in the app language) for a failed check-in call (error text comes from `bump_checkin`). */
export function checkinErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  if (message.includes('not_member')) return t('error.notMember');
  if (message.includes('invalid_day') || message.includes('invalid_input')) {
    return t('checkin.err.invalidInput');
  }
  if (message.includes('not_authenticated')) return t('error.signInFirst');
  const lower = message.toLowerCase();
  if (lower.includes('network') || lower.includes('fetch')) {
    return t('checkin.err.network');
  }
  return t('checkin.err.generic');
}
