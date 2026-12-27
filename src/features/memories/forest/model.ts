/**
 * MA3-322 (V6-2): the memory forest as a world in three dimensions (docs/FOREST_PLAN.md). A tree
 * for every year, a branch for every month, and something hanging for every memory. Everything is
 * worked out from the memories alone and is the same every time.
 *
 * Units are tree units: the ground is y = 0, up is +y, and a grown tree is about 10 high.
 */
import type { Memory } from '../types';
import { SPRITE } from './sheet';

export type Vec = { x: number; y: number; z: number };

/** A painted piece that always faces the camera. `size` is its half width. */
export type Sprite = Vec & {
  cell: number;
  size: number;
  turn: number;
  /** A memory that has just arrived: 1 grows into place, 2 is the light that goes with it. */
  fresh?: 1 | 2;
  /** What hangs: the point of the wood its stem grows from. */
  from?: Vec;
};

/**
 * A length of wood from one point to the next: `r` thick at `a`, `to` thick at `b`. `v` is how far
 * along its branch `a` is, so the bark runs on from one length to the next.
 */
export type Limb = { a: Vec; b: Vec; r: number; to: number; v: number };

/** A memory's place: where its middle hangs, and the point of the wood its stem grows from. */
export type Leaf = Vec & { from: Vec; memory: Memory };

export type Branch = {
  /** 1..12 */
  month: number;
  count: number;
  /** Where its name hangs, and where the camera looks to see it. */
  tip: Vec;
  middle: Vec;
  /** The direction it grows in, as a camera angle that looks at it from outside. */
  angle: number;
};

/** Where a trunk stands on the ground, and how far its shade reaches. */
export type Foot = { x: number; z: number; r: number };

export type Tree = {
  foot: Foot;
  year: number;
  count: number;
  at: Vec;
  limbs: Limb[];
  sprites: Sprite[];
  branches: Branch[];
  leaves: Leaf[];
};

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** The season of a month (1..12) where we live, north of the equator. */
export function seasonOf(month: number): Season {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  return month >= 9 && month <= 11 ? 'autumn' : 'winter';
}

/**
 * One piece of a crown in its month's season: blossom in spring, mostly leaves in summer, gold in
 * autumn, pale blossom under snow in winter. `light` is 0 (deep) to 8 (pale).
 */
function piece(month: number, light: number, rnd: (from?: number, to?: number) => number): number {
  const season = seasonOf(month);
  const roll = rnd();
  const blossom = rnd() < 0.5 ? SPRITE.blossom : SPRITE.blossomTurned;
  const leaf = SPRITE.leaf + Math.max(0, Math.min(3, Math.round(light / 2.6)));
  if (season === 'winter') {
    if (roll < 0.08) return SPRITE.snow;
    return blossom + Math.max(5, light);
  }
  if (season === 'summer' && roll < 0.7) return leaf;
  if (season === 'autumn' && roll < 0.8) {
    return SPRITE.autumn + Math.max(0, Math.min(2, Math.floor((8 - light) / 3 + rnd(-0.3, 0.6))));
  }
  return season === 'spring' && roll < 0.09 ? leaf : blossom + light;
}

/** Snow lies in small flecks. */
const sizeOf = (cell: number) => (cell === SPRITE.snow ? 0.5 : 1);

export type Stage = 'seed' | 'sprout' | 'young' | 'blooming' | 'grand';

const SIZE: Record<Stage, number> = {
  seed: 0.42,
  sprout: 0.55,
  young: 0.72,
  blooming: 0.87,
  grand: 1,
};

/** A year's tree only ever grows with what was put on it. */
export function stageOf(count: number): Stage {
  if (count >= 40) return 'grand';
  if (count >= 15) return 'blooming';
  if (count >= 5) return 'young';
  return count >= 1 ? 'sprout' : 'seed';
}

function random(seed: number) {
  let state = (seed % 2147483646) + 1;
  return (from = 0, to = 1) => {
    state = (state * 16807) % 2147483647;
    return from + ((state - 1) / 2147483646) * (to - from);
  };
}

const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });

function bezier(a: Vec, b: Vec, c: Vec, t: number): Vec {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    y: u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    z: u * u * a.z + 2 * u * t * b.z + t * t * c.z,
  };
}

/** Straight down from the wood: a leaf hangs, it is never laid across its branch. */
const hang = (from: Vec, drop: number, aside = { x: 0, z: 0 }): Vec => ({
  x: from.x + aside.x,
  y: from.y - drop,
  z: from.z + aside.z,
});

const between = (a: Vec, b: Vec) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

/** A bent branch as a chain of limbs, thinner towards its end. */
function wood(a: Vec, b: Vec, c: Vec, from: number, to: number, parts: number): Limb[] {
  const limbs: Limb[] = [];
  let v = 0;
  for (let i = 0; i < parts; i++) {
    const start = bezier(a, b, c, i / parts);
    const end = bezier(a, b, c, (i + 1) / parts);
    limbs.push({
      a: start,
      b: end,
      r: from + ((to - from) * i) / parts,
      to: from + ((to - from) * (i + 1)) / parts,
      v,
    });
    v += between(start, end);
  }
  return limbs;
}

/** What hangs on the branch for a memory. `today` is the phone's `YYYY-MM-DD`. */
export function cellOf(memory: Memory, today: string): number {
  if (memory.kind === 'letter') {
    return memory.locked || memory.day > today ? SPRITE.sealed : SPRITE.letter;
  }
  if (memory.day > today) return SPRITE.bud;
  if (memory.day === today) return SPRITE.today;
  return memory.kind === 'anniversary' ? SPRITE.heart : SPRITE.memory;
}

/**
 * One year's tree, standing at `at`. `detail` thins the blossom of a tree seen from far off; what
 * stands for a memory is never thinned.
 */
export function buildTree(
  year: number,
  memories: readonly Memory[],
  today: string,
  at: Vec = { x: 0, y: 0, z: 0 },
  detail = 1,
): Tree {
  const own = memories.filter((m) => Number(m.day.slice(0, 4)) === year);
  const scale = SIZE[stageOf(own.length)];
  const rnd = random(year * 31 + 7);
  const place = (x: number, y: number, z: number): Vec =>
    add(at, { x: x * scale, y: y * scale, z: z * scale });

  const limbs: Limb[] = [];
  const sprites: Sprite[] = [];
  const branches: Branch[] = [];
  const leaves: Leaf[] = [];

  // Two trunks that wind round each other, one for each of the two.
  for (const half of [Math.PI / 4, (Math.PI * 5) / 4]) {
    let last = place(Math.cos(half) * 0.8, 0, Math.sin(half) * 0.8);
    let v = 0;
    // Wide at the foot, where the roots begin.
    const thick = (t: number) => (0.62 - t * 0.3 + Math.max(0, 0.16 - t) * 1.6) * scale;
    for (let i = 1; i <= 16; i++) {
      const t = i / 16;
      const turn = half + t * Math.PI * 1.5;
      const out = 0.8 - Math.sin(t * Math.PI) * 0.15 - t * 0.3;
      const next = place(Math.cos(turn) * out, t * 4.6, Math.sin(turn) * out);
      limbs.push({ a: last, b: next, r: thick((i - 1) / 16), to: thick(t), v });
      v += between(last, next);
      last = next;
    }
    for (let i = 0; i < 4; i++) {
      const turn = half + i * 0.75 + 0.3;
      limbs.push(
        ...wood(
          place(Math.cos(half) * 0.8, 0.55, Math.sin(half) * 0.8),
          place(Math.cos(turn) * 1.3, 0.1, Math.sin(turn) * 1.3),
          place(Math.cos(turn) * 2.3, 0, Math.sin(turn) * 2.3),
          0.3 * scale,
          0.03 * scale,
          4,
        ),
      );
    }
  }

  // `month` dresses the clump for its season.
  const clump = (centre: Vec, radius: number, count: number, lift: number, month: number) => {
    for (let i = 0; i < Math.round(count * detail); i++) {
      const round = rnd(0, Math.PI * 2);
      const height = rnd(-1, 1);
      const flat = Math.sqrt(1 - height * height);
      const deep = Math.cbrt(rnd(0.15, 1));
      // Lit from above: the underside is deep, the top pale.
      const shade = Math.max(0, Math.min(8, Math.round(lift + height * 3 + rnd(-0.8, 0.8))));
      const cell = piece(month, shade, rnd);
      sprites.push({
        ...add(centre, {
          x: Math.cos(round) * flat * radius * deep,
          y: height * radius * 0.7 * deep,
          z: Math.sin(round) * flat * radius * deep,
        }),
        cell,
        // Fewer, larger pieces keep a distant tree full.
        size: ((rnd(0.36, 0.58) * scale) / Math.sqrt(detail)) * sizeOf(cell),
        // Only a little, or the light would come from everywhere.
        turn: rnd(-0.6, 0.6),
      });
    }
  };

  // Small wood off a branch, each with its own sprigs at the end.
  const twigs = (a: Vec, b: Vec, c: Vec, month: number, full: number) => {
    [0.38, 0.56, 0.74, 0.92].forEach((t, i) => {
      const from = bezier(a, b, c, t);
      const turn = ((month - 1) / 12) * Math.PI * 2 + (i % 2 ? 1.2 : -1.2) + rnd(-0.3, 0.3);
      const reach = rnd(0.8, 1.4) * scale;
      const end = add(from, {
        x: -Math.sin(turn) * reach,
        y: rnd(0.3, 1.1) * scale,
        z: -Math.cos(turn) * reach,
      });
      const bend = { x: (from.x + end.x) / 2, y: from.y + 0.1 * scale, z: (from.z + end.z) / 2 };
      limbs.push(...wood(from, bend, end, 0.1 * scale, 0.015 * scale, detail < 1 ? 2 : 3));
      clump(end, 0.6 * scale, 4 * full, 4.4, month);
    });
  };

  const thisMonth = today.slice(0, 7);
  for (let month = 1; month <= 12; month++) {
    // Twelve branches like the hours of a clock: walking round the tree walks through the year.
    const angle = ((month - 1) / 12) * Math.PI * 2;
    const out = { x: -Math.sin(angle), z: -Math.cos(angle) };
    const rise = [0, 1.7, 0.8][(month - 1) % 3];
    const from = place(out.x * 0.15, 3.3 + rise * 0.55, out.z * 0.15);
    const length = 4.3 - rise * 0.5;
    const bend = place(out.x * length * 0.45, 5.2 + rise, out.z * length * 0.45);
    const tip = place(out.x * length, 4.9 + rise, out.z * length);
    limbs.push(...wood(from, bend, tip, 0.3 * scale, 0.05 * scale, 7));

    const inMonth = own
      .filter((m) => Number(m.day.slice(5, 7)) === month)
      .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt));
    const ahead = `${year}-${String(month).padStart(2, '0')}` > thisMonth;
    // A month still to come is in bud; a month with memories is fuller.
    const full = ahead ? 0.3 : 0.75 + Math.min(inMonth.length, 12) * 0.035;
    twigs(from, bend, tip, month, full);
    clump(tip, 1.15 * scale, 12 * full, 4.6, month);
    clump(bezier(from, bend, tip, 0.68), 1.2 * scale, 5 * full, 3.4, month);
    const high = place(out.x * 1.3, 7 + rise * 0.6, out.z * 1.3);
    limbs.push(...wood(bezier(from, bend, tip, 0.3), bend, high, 0.13 * scale, 0.02 * scale, 3));
    clump(high, 1.4 * scale, 10 * full, 5.2, month);
    if (ahead) {
      for (let i = 0; i < 4; i++) {
        sprites.push({
          ...bezier(from, bend, tip, rnd(0.5, 1)),
          cell: SPRITE.bud,
          size: 0.2 * scale,
          turn: 0,
        });
      }
    }

    // Each memory sits on its branch: earlier days nearer the trunk, more of a day beside and behind.
    const perDay = new Map<string, number>();
    for (const memory of inMonth) {
      const nth = perDay.get(memory.day) ?? 0;
      perDay.set(memory.day, nth + 1);
      const day = Number(memory.day.slice(8));
      const along = 0.34 + (day / 31) * 0.66 - Math.floor(nth / 3) * 0.07;
      const on = bezier(from, bend, tip, Math.max(0.2, along));
      const side = (nth % 3) - 1;
      const drop = (0.34 + (side === 0 ? 0.24 : 0) + Math.floor(nth / 3) * 0.3) * scale;
      const aside = { x: -out.z * side * 0.3 * scale, z: out.x * side * 0.3 * scale };
      leaves.push({ ...hang(on, drop, aside), from: on, memory });
    }
    branches.push({
      month,
      count: inMonth.length,
      tip: add(tip, { x: 0, y: 1.1 * scale, z: 0 }),
      middle: bezier(from, bend, tip, 0.7),
      angle,
    });
  }

  // The heart of the crown.
  clump(place(0, 7.4, 0), 2.3 * scale, 34, 5, Number(today.slice(5, 7)));

  meadow(sprites, rnd, at, 4.6 * scale, 100 * detail);

  const foot = { x: at.x, z: at.z, r: 3.4 * scale };
  return { year, count: own.length, at, foot, limbs, sprites, branches, leaves };
}

/** Grass and flowers about the foot of a trunk, thickest close to it. */
function meadow(
  sprites: Sprite[],
  rnd: (from?: number, to?: number) => number,
  at: Vec,
  radius: number,
  count: number,
) {
  for (let i = 0; i < count; i++) {
    const round = rnd(0, Math.PI * 2);
    const far = (0.2 + rnd() * 0.8) * radius;
    const flower = rnd() < 0.1;
    const size = flower ? rnd(0.16, 0.24) : rnd(0.24, 0.46);
    sprites.push({
      x: at.x + Math.cos(round) * far,
      // The art's foot is at the bottom of its cell.
      y: at.y + size * 0.85,
      z: at.z + Math.sin(round) * far,
      cell: flower ? SPRITE.daisy : SPRITE.grass,
      size,
      turn: 0,
    });
  }
}

export type Day = { day: number; count: number; at: Vec };

export type Bough = {
  foot: Foot;
  limbs: Limb[];
  sprites: Sprite[];
  leaves: Leaf[];
  days: Day[];
  /** The top of the highest day, for climbing. */
  height: number;
};

/**
 * One month seen close: a tall bough with a twig for every day that has a memory, the first day
 * lowest. It grows as tall as the month needs, so nothing is ever crowded out.
 */
export function buildBough(
  year: number,
  month: number,
  memories: readonly Memory[],
  today: string,
): Bough {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const byDay = new Map<number, Memory[]>();
  for (const memory of memories) {
    if (!memory.day.startsWith(prefix)) continue;
    const day = Number(memory.day.slice(8));
    byDay.set(day, [...(byDay.get(day) ?? []), memory]);
  }
  const rnd = random(year * 100 + month);
  const limbs: Limb[] = [];
  const sprites: Sprite[] = [];
  const leaves: Leaf[] = [];
  const days: Day[] = [];
  const sway = (y: number) => Math.sin(y * 0.55) * 0.3;

  const clump = (centre: Vec, radius: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const round = rnd(0, Math.PI * 2);
      const height = rnd(-1, 1);
      const deep = Math.cbrt(rnd(0.15, 1)) * radius;
      const flat = Math.sqrt(1 - height * height) * deep;
      const shade = Math.max(0, Math.min(8, Math.round(4.4 + height * 3 + rnd(-0.8, 0.8))));
      const cell = piece(month, shade, rnd);
      sprites.push({
        x: centre.x + Math.cos(round) * flat,
        y: centre.y + height * deep * 0.7,
        z: centre.z + Math.sin(round) * flat,
        cell,
        size: rnd(0.34, 0.54) * sizeOf(cell),
        turn: rnd(-0.6, 0.6),
      });
    }
  };

  let y = 2.4;
  [...byDay.keys()]
    .sort((a, b) => a - b)
    .forEach((day, index) => {
      const own = byDay.get(day)!.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const side = index % 2 ? -1 : 1;
      const rows = Math.ceil(own.length / 3);
      y += (rows - 1) * 0.65;
      const from = { x: sway(y - 0.7), y: y - 0.7, z: 0 };
      const bend = { x: side * 0.9, y: y + 0.35, z: 0 };
      const tip = { x: side * 2.3, y, z: rnd(-0.35, 0.35) };
      limbs.push(...wood(from, bend, tip, 0.13, 0.04, 6));
      own.forEach((memory, nth) => {
        const row = Math.floor(nth / 3);
        const on = bezier(from, bend, tip, 1 - (nth % 3) * 0.29 - (row % 3) * 0.08);
        // Neighbours hang at two lengths, so they overlap less.
        const drop = 0.68 + (nth % 3 === 1 ? 0.45 : 0) + row * 0.65;
        leaves.push({ ...hang(on, drop), from: on, memory });
      });
      // Behind the twig, so it never hides what hangs there.
      const fork = bezier(from, bend, tip, 0.55);
      const shoot = { x: side * 1.7, y: y + 1.15, z: 0.9 };
      limbs.push(...wood(fork, { x: side * 1.2, y: y + 0.7, z: 0.3 }, shoot, 0.07, 0.015, 3));
      clump(shoot, 0.7, 7);
      clump({ x: side * 2.5, y: y + 0.35, z: 0.55 }, 0.7, 7);
      days.push({ day, count: own.length, at: { x: side * 2.55, y: y + 0.3, z: tip.z } });
      y += 1.35;
    });
  const height = Math.max(y, 6);

  const parts = Math.ceil(height * 2);
  const thick = (t: number) => 0.56 - 0.42 * t + Math.max(0, 0.9 - t * height) * 0.3;
  for (let i = 0; i < parts; i++) {
    const a = (i / parts) * height;
    const b = ((i + 1) / parts) * height;
    limbs.push({
      a: { x: sway(a), y: a, z: 0 },
      b: { x: sway(b), y: b, z: 0 },
      r: thick(i / parts),
      to: thick((i + 1) / parts),
      v: a,
    });
  }
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * Math.PI * 2 + 0.4;
    const root = (far: number, up: number) => ({
      x: Math.cos(turn) * far,
      y: up,
      z: Math.sin(turn) * far,
    });
    limbs.push(...wood(root(0.15, 0.5), root(0.5, 0.05), root(0.95, -0.05), 0.22, 0.06, 4));
  }
  // The crown: boughs that spread from the top of the trunk.
  const top = { x: sway(height), y: height, z: 0 };
  for (const [x, up, z] of [
    [-2, 1, 0.6],
    [1.9, 1.3, 0.4],
    [-0.8, 2.1, -0.2],
    [0.7, 1.7, 1.2],
  ]) {
    const end = { x: top.x + x, y: height + up, z };
    limbs.push(
      ...wood(top, { x: top.x + x * 0.3, y: height + up * 0.8, z: z * 0.3 }, end, 0.13, 0.02, 4),
    );
    clump(end, 1.05, 18);
  }
  clump({ x: top.x, y: height + 1, z: 0.4 }, 1.9, 34);
  // Behind the trunk, so the tree has depth.
  for (let at = 3; at < height - 2; at += 2.6) {
    const side = at % 5.2 < 2.6 ? -1 : 1;
    const end = { x: sway(at) + side * 1.7, y: at + 0.9, z: 2.2 };
    limbs.push(
      ...wood(
        { x: sway(at), y: at, z: 0 },
        { x: side * 0.5, y: at + 0.8, z: 0.9 },
        end,
        0.1,
        0.02,
        4,
      ),
    );
    clump(end, 1.05, 14);
  }
  meadow(sprites, rnd, { x: 0, y: 0, z: 0 }, 3.8, 80);
  return { foot: { x: 0, z: 0, r: 3 }, limbs, sprites, leaves, days, height };
}

/** The years that have a tree: this one, and every year with a memory or a letter. */
export function forestYears(memories: readonly Memory[], today: string): number[] {
  const years = new Set(memories.map((m) => Number(m.day.slice(0, 4))));
  years.add(Number(today.slice(0, 4)));
  return [...years].sort((a, b) => a - b);
}

/** Where a year's tree stands: along a winding path, the oldest first. */
export function treePlace(index: number): Vec {
  return { x: index % 2 ? 7.5 : -1.5 * (index % 4), y: 0, z: index * 15 };
}

export function buildForest(memories: readonly Memory[], today: string): Tree[] {
  return forestYears(memories, today).map((year, index) =>
    buildTree(year, memories, today, treePlace(index), 0.3),
  );
}
