import type { HabitDraft } from './api';
import { normalizeMask, scheduleToStore } from './schedule';
import type { HabitKind } from './validation';

/**
 * One change made right in the habit sheet (#43), without opening the edit form. Title, type and
 * deletion stay in the form. Pure on purpose: the draft and the optimistic row are tested here.
 */
export type QuickEdit =
  | { field: 'section'; sectionId: string }
  /** A `time` value ("09:00:00"), or null for no reminder. */
  | { field: 'reminder'; remindAt: string | null }
  /** The repeat-days bitmask (P4). */
  | { field: 'days'; days: number }
  /** A counter's daily goal. */
  | { field: 'goal'; target: number };

/** The habit columns a quick edit reads and writes. */
export type QuickHabit = {
  title: string;
  kind: string;
  target: number;
  remind_at: string | null;
  section_id: string;
  days?: number | null;
  days_from?: string | null;
};

/**
 * What `updateHabit` needs for this change: the habit's own values with only the edited field
 * changed, so nothing else is reset. A repeat change starts tomorrow like in the form (MA3-40
 * rule, `scheduleToStore`). Null when the change would not change anything, or when it does not
 * apply (a goal on a check habit).
 */
export function quickEditDraft(
  habit: QuickHabit,
  edit: QuickEdit,
  today: string,
): { draft: HabitDraft; moveToSectionId?: string } | null {
  const draft: HabitDraft = {
    title: habit.title,
    kind: habit.kind as HabitKind,
    targetText: String(habit.target),
    remindAt: habit.remind_at,
  };
  switch (edit.field) {
    case 'section':
      return edit.sectionId === habit.section_id
        ? null
        : { draft, moveToSectionId: edit.sectionId };
    case 'reminder':
      return sameRemindAt(edit.remindAt, habit.remind_at)
        ? null
        : { draft: { ...draft, remindAt: edit.remindAt } };
    case 'days':
      return normalizeMask(edit.days) === normalizeMask(habit.days)
        ? null
        : { draft: { ...draft, schedule: scheduleToStore(edit.days, habit, today) } };
    case 'goal':
      return habit.kind !== 'counter' || edit.target === habit.target
        ? null
        : { draft: { ...draft, targetText: String(edit.target) } };
  }
}

/**
 * The habit as it will look once saved, shown at once in the sheet, the row and Home while the
 * server answers. A section move keeps the position; the server's answer puts it at the end.
 */
export function applyQuickEdit<T extends QuickHabit>(habit: T, edit: QuickEdit, today: string): T {
  switch (edit.field) {
    case 'section':
      return { ...habit, section_id: edit.sectionId };
    case 'reminder':
      return { ...habit, remind_at: edit.remindAt };
    case 'days': {
      if (normalizeMask(edit.days) === normalizeMask(habit.days)) return habit;
      return { ...habit, ...scheduleToStore(edit.days, habit, today) };
    }
    case 'goal':
      return habit.kind === 'counter' ? { ...habit, target: edit.target } : habit;
  }
}

/** "09:00" and "09:00:00" are the same reminder. */
function sameRemindAt(a: string | null, b: string | null): boolean {
  return (a ?? '').slice(0, 5) === (b ?? '').slice(0, 5);
}
