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
 * Every memory, split into what hangs together on a tree with `room` places. The first page holds
 * the letters still sealed (the ones opening soonest, a few at most), then the memories added
 * last; the pages after it hold the older ones, so none is out of reach.
 */
export function hangingPages(memories: Memory[], room: number, today: string): Memory[][] {
  if (room <= 0) return [];
  const sealed = memories
    .filter((m) => keepsakeOf(m, today) === 'envelope')
    .sort((a, b) => a.day.localeCompare(b.day));
  const rest = memories
    .filter((m) => keepsakeOf(m, today) !== 'envelope')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const all = [...sealed.slice(0, MAX_ENVELOPES), ...rest, ...sealed.slice(MAX_ENVELOPES)];
  const pages: Memory[][] = [];
  for (let at = 0; at < all.length; at += room) pages.push(all.slice(at, at + room));
  return pages;
}

const RESTING_AFTER_DAYS = 30;

/** Nothing was added for a month: the tree rests. It never dries out. */
export function isResting(memories: Memory[], now: number): boolean {
  if (memories.length === 0) return false;
  const newest = Math.max(...memories.map((m) => Date.parse(m.createdAt)));
  return now - newest > RESTING_AFTER_DAYS * 24 * 60 * 60 * 1000;
}
