/**
 * Where things hang on each tree picture. All numbers are in the picture's own units (780 by 880,
 * see scripts/memory-tree/tree.html) and scale with it on the screen.
 */
import type { Keepsake, Stage } from './logic';

export const SCENE = { width: 780, height: 880 } as const;

export const KEEPSAKE_SIZE: Record<Keepsake, { width: number; height: number }> = {
  photo: { width: 104, height: 122 },
  note: { width: 104, height: 116 },
  envelope: { width: 104, height: 74 },
  letter: { width: 104, height: 96 },
  heart: { width: 80, height: 76 },
  bud: { width: 56, height: 80 },
};

/** A rope: `x` across, where it is tied, and where what it holds begins. */
export type Slot = { x: number; anchor: number; top: number };

const slot = (x: number, anchor: number, top: number): Slot => ({ x, anchor, top });

/** A sprout has no branch to hold anything: a string is tied across above it. */
export const STRING = { from: 30, to: 750, y: 90, sag: 100 } as const;

export function stringY(x: number): number {
  const t = (x - STRING.from) / (STRING.to - STRING.from);
  return STRING.y + 2 * t * (1 - t) * STRING.sag;
}

const pegged = (x: number) => slot(x, stringY(x), stringY(x) + 34);

/** Newest first, so the first slots are the easiest to see. */
export const SLOTS: Record<Stage, readonly Slot[]> = {
  seed: [],
  sprout: [pegged(150), pegged(630), pegged(310), pegged(470)],
  young: [
    slot(165, 490, 560),
    slot(622, 490, 548),
    slot(272, 520, 626),
    slot(510, 522, 618),
    slot(390, 385, 445),
  ],
  blooming: [
    slot(108, 440, 520),
    slot(672, 440, 506),
    slot(222, 478, 610),
    slot(560, 476, 600),
    slot(304, 392, 468),
    slot(478, 385, 456),
    slot(390, 292, 340),
  ],
  grand: [
    slot(104, 455, 548),
    slot(676, 455, 534),
    slot(214, 470, 650),
    slot(566, 470, 640),
    slot(304, 405, 482),
    slot(478, 405, 470),
    slot(390, 300, 350),
    slot(168, 330, 372),
  ],
};
