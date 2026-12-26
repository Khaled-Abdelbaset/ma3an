/** Pure rules of adding, showing and listing memories (docs/MEMORIES.md). */
import { newestFirst } from '../logic';
import type { Memory, MemoryKind, NewMemory } from '../types';

export const TITLE_MAX = 80;
export const NOTE_MAX = 2000;
export const LETTER_MAX = 4000;

export const FIRST_DAY = '1900-01-01';
export const LAST_DAY = '2100-12-31';

/** The kinds that hang as keepsakes; a letter has its own steps. */
export const KEEPSAKE_KINDS = ['moment', 'date', 'trip', 'visit', 'anniversary'] as const;
export const ALL_KINDS: readonly MemoryKind[] = [...KEEPSAKE_KINDS, 'letter'];

export type Step = 'kind' | 'keepsake' | 'words' | 'title' | 'day';

/** One screen each. A saved letter stays a letter, so it is not asked its kind again. */
export function stepsFor(kind: MemoryKind, editingLetter: boolean): Step[] {
  const rest: Step[] = [kind === 'letter' ? 'words' : 'keepsake', 'title', 'day'];
  return editingLetter ? rest : ['kind', ...rest];
}

export type Draft = {
  kind: MemoryKind;
  title: string;
  note: string;
  day: string | null;
  /** `HH:MM`, or null when none is wanted. */
  time: string | null;
  /** A photo picked now; an edit without one keeps the saved photo. */
  photo: NonNullable<NewMemory['photo']> | null;
  /** The saved photo is to be taken off. */
  removePhoto: boolean;
};

export function draftOf(memory: Memory | undefined, kind: MemoryKind, today: string): Draft {
  return {
    kind: memory?.kind ?? kind,
    title: memory?.title ?? '',
    note: memory?.note ?? '',
    // A new keepsake is most often about today; a letter's opening day is chosen on purpose.
    day: memory?.day ?? (kind === 'letter' ? null : today),
    time: memory?.time ?? null,
    photo: null,
    removePhoto: false,
  };
}

/** `YYYY-MM-DD` moved by whole days, months or years; a short month keeps its last day. */
export function shiftDay(day: string, by: { days?: number; months?: number }): string {
  const [year, month, date] = day.split('-').map(Number);
  let result: Date;
  if (by.months) {
    const last = new Date(Date.UTC(year, month + by.months, 0)).getUTCDate();
    result = new Date(Date.UTC(year, month - 1 + by.months, Math.min(date, last)));
  } else {
    result = new Date(Date.UTC(year, month - 1, date + (by.days ?? 0)));
  }
  return result.toISOString().slice(0, 10);
}

/** The first day a letter may be set to open: it has to wait at least one night. */
export function firstOpeningDay(today: string): string {
  return shiftDay(today, { days: 1 });
}

export type Problem = 'words' | 'title' | 'day' | 'letterDay';

/** What is missing on one step, or null. `savedDay` may be kept even once it has passed. */
export function stepProblem(
  step: Step,
  draft: Draft,
  today: string,
  savedDay: string | null = null,
): Problem | null {
  if (step === 'words' && !draft.note.trim()) return 'words';
  if (step === 'title' && !draft.title.trim()) return 'title';
  if (step === 'day') {
    if (!draft.day) return 'day';
    if (draft.kind === 'letter' && draft.day !== savedDay && draft.day <= today) {
      return 'letterDay';
    }
  }
  return null;
}

/** The first step that still needs something, so saving can send the person there. */
export function firstProblem(
  steps: readonly Step[],
  draft: Draft,
  today: string,
  savedDay: string | null = null,
): { step: Step; problem: Problem } | null {
  for (const step of steps) {
    const problem = stepProblem(step, draft, today, savedDay);
    if (problem) return { step, problem };
  }
  return null;
}

export function newMemoryOf(draft: Draft & { day: string }): NewMemory & { removePhoto?: boolean } {
  const keepsake = draft.kind !== 'letter';
  return {
    kind: draft.kind,
    day: draft.day,
    title: draft.title.trim(),
    note: draft.note.trim(),
    ...(keepsake && draft.time ? { time: draft.time } : null),
    ...(keepsake && draft.photo ? { photo: draft.photo } : null),
    ...(keepsake && !draft.photo && draft.removePhoto ? { removePhoto: true } : null),
  };
}

/** Whole days from `today` to `day`; negative once it has passed. */
export function daysUntil(day: string, today: string): number {
  const utc = (value: string) => {
    const [year, month, date] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, date);
  };
  return Math.round((utc(day) - utc(today)) / 86_400_000);
}

/**
 * How a letter looks to this person: `locked` cannot be opened yet, `waiting` is my own letter
 * still sealed for my partner (I may read it), `ready` can be opened.
 */
export type LetterState = 'locked' | 'waiting' | 'ready';

export function letterState(memory: Memory, today: string): LetterState {
  if (memory.locked) return 'locked';
  return memory.mine && memory.day > today ? 'waiting' : 'ready';
}

export type OnThisDay = { memory: Memory; years: number };

/** Same day and month in an earlier year, the nearest year first. */
export function onThisDay(memories: readonly Memory[], today: string): OnThisDay[] {
  const year = Number(today.slice(0, 4));
  return memories
    .filter((m) => !m.locked && m.day.slice(4) === today.slice(4) && m.day < today)
    .map((memory) => ({ memory, years: year - Number(memory.day.slice(0, 4)) }))
    .filter((found) => found.years > 0)
    .sort((a, b) => a.years - b.years);
}

export type TimelineRow =
  | { type: 'month'; key: string; year: number; month: number; newYear: boolean }
  | { type: 'memory'; key: string; memory: Memory; tilt: 1 | -1 };

/** Newest day first, with a heading wherever the month changes. */
export function timelineRows(memories: readonly Memory[]): TimelineRow[] {
  const sorted = [...memories].sort(newestFirst);
  const rows: TimelineRow[] = [];
  let lastMonth = '';
  sorted.forEach((memory, index) => {
    const month = memory.day.slice(0, 7);
    if (month !== lastMonth) {
      rows.push({
        type: 'month',
        key: month,
        year: Number(month.slice(0, 4)),
        month: Number(month.slice(5)),
        newYear: month.slice(0, 4) !== lastMonth.slice(0, 4),
      });
      lastMonth = month;
    }
    rows.push({ type: 'memory', key: memory.id, memory, tilt: index % 2 ? 1 : -1 });
  });
  return rows;
}
