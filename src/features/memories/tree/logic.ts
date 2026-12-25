/** MA3-322: the pure rules of the Memory Tree screen (docs/MEMORIES.md). */
import type { Memory } from '../types';

export type Stage = 'seed' | 'sprout' | 'young' | 'blooming' | 'grand';

/** The fewest memories and letters each stage needs. The tree only ever grows with them. */
const STAGES: readonly (readonly [Stage, number])[] = [
  ['seed', 0],
  ['sprout', 1],
  ['young', 5],
  ['blooming', 15],
  ['grand', 40],
];

export type Growth = {
  stage: Stage;
  /** The stage after this one; null when the tree is fully grown. */
  next: Stage | null;
  /** How many more memories reach it. */
  left: number;
  /** How far through this stage, 0..1. */
  progress: number;
};

export function growth(count: number): Growth {
  let index = 0;
  while (index + 1 < STAGES.length && count >= STAGES[index + 1][1]) index++;
  const [stage, from] = STAGES[index];
  const next = STAGES[index + 1];
  if (!next) return { stage, next: null, left: 0, progress: 1 };
  return {
    stage,
    next: next[0],
    left: next[1] - count,
    progress: (count - from) / (next[1] - from),
  };
}

export type Keepsake = 'photo' | 'note' | 'envelope' | 'letter' | 'heart' | 'bud';

/** What a memory looks like on the tree. `today` is the phone's `YYYY-MM-DD`. */
export function keepsakeOf(memory: Memory, today: string): Keepsake {
  if (memory.kind === 'letter') {
    return memory.locked || memory.day > today ? 'envelope' : 'letter';
  }
  // A plan: it shows as a bud until its day.
  if (memory.day > today) return 'bud';
  if (memory.kind === 'anniversary') return 'heart';
  return memory.photoUri ? 'photo' : 'note';
}

const MAX_ENVELOPES = 3;

/**
 * What hangs on the tree when it has `room` places: the letters still sealed (the ones opening
 * soonest, a few at most), then the memories added last.
 */
export function hanging(memories: Memory[], room: number, today: string): Memory[] {
  const sealed = memories
    .filter((m) => keepsakeOf(m, today) === 'envelope')
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(0, MAX_ENVELOPES);
  const rest = memories
    .filter((m) => keepsakeOf(m, today) !== 'envelope')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return [...sealed, ...rest].slice(0, room);
}

/** A memory of this day and month in an earlier year, the latest such year first. */
export function onThisDay(
  memories: Memory[],
  today: string,
): { memory: Memory; years: number } | null {
  const found = memories
    .filter((m) => !m.locked && m.day.slice(5) === today.slice(5) && m.day < today)
    .sort((a, b) => b.day.localeCompare(a.day))[0];
  if (!found) return null;
  return { memory: found, years: Number(today.slice(0, 4)) - Number(found.day.slice(0, 4)) };
}

const RESTING_AFTER_DAYS = 30;

/** Nothing was added for a month: the tree rests. It never dries out. */
export function isResting(memories: Memory[], now: number): boolean {
  if (memories.length === 0) return false;
  const newest = Math.max(...memories.map((m) => Date.parse(m.createdAt)));
  return now - newest > RESTING_AFTER_DAYS * 24 * 60 * 60 * 1000;
}
