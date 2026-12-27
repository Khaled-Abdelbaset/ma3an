/**
 * "طريقنا", as the owner approved it: a path from where the month began, up to the bench where we
 * sit. Pure: days and things in, places on a 412 by 892 page out. Nothing is random at draw time,
 * so the same month looks the same on every render.
 */
import { daysBetween, type DayContent } from '../logic';
import type { Category } from '../types';

export const PAGE = { width: 412, height: 892 } as const;

type Point = [number, number];

/** From the bench (t = 0) down to where we are standing (t = 1). */
const SPINE: Point[] = [
  [214, 444],
  [246, 466],
  [252, 490],
  [206, 518],
  [146, 548],
  [134, 590],
  [190, 628],
  [276, 672],
  [296, 728],
  [232, 784],
  [160, 846],
  [150, 900],
];

/** A smooth curve through the spine. */
export function at(t: number): Point {
  const n = SPINE.length - 1;
  const clamped = Math.min(1, Math.max(0, t));
  const i = Math.min(n - 1, Math.floor(clamped * n));
  const f = clamped * n - i;
  const [p0, p1, p2, p3] = [i - 1, i, i + 1, i + 2].map((k) => SPINE[Math.max(0, Math.min(n, k))]);
  const curve = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (c - a) * f +
      (2 * a - 5 * b + 4 * c - d) * f * f +
      (3 * b - a - 3 * c + d) * f * f * f);
  return [curve(p0[0], p1[0], p2[0], p3[0]), curve(p0[1], p1[1], p2[1], p3[1])];
}

/** Narrow far away, wide at our feet. */
export const widthAt = (t: number) => 5 + Math.pow(t, 1.7) * 104;

/** The outline of the path. */
export function pathOutline(steps = 90): string {
  const side = (k: 1 | -1) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const [x, y] = at(t);
      const [ax, ay] = at(t - 0.004);
      const [bx, by] = at(t + 0.004);
      const length = Math.hypot(bx - ax, by - ay) || 1;
      const half = (widthAt(t) / 2) * k;
      return `${(x - ((by - ay) / length) * half).toFixed(1)} ${(y + ((bx - ax) / length) * half).toFixed(1)}`;
    });
  return `M${[...side(1), ...side(-1).reverse()].join('L')}Z`;
}

/** The same numbers for the same seed. */
export function seeded(seed: number) {
  let state = (Math.abs(Math.trunc(seed)) % 2147483646) + 1;
  return (to = 1, from = 0) => {
    state = (state * 16807) % 2147483647;
    return from + (state / 2147483647) * (to - from);
  };
}

/** Where a day stands on the path: the first day near us, the sit-down's day by the bench. */
export function dayT(day: string, from: string, to: string): number {
  const length = Math.max(1, daysBetween(from, to));
  const gone = Math.min(length, Math.max(0, daysBetween(from, day)));
  return 0.93 - (gone / length) * 0.86;
}

export type Bloom = {
  day: string;
  /** A moment lights a lantern, a face is a small flower. */
  kind: Exclude<Category, 'moment'> | 'lantern' | 'face';
  x: number;
  y: number;
  scale: number;
};

/** A day shows at most this many; the rest are on its own screen. */
const PER_DAY = 3;

export function blooms(days: readonly DayContent[], from: string, to: string): Bloom[] {
  return days.flatMap(({ day, items }, index) => {
    const t = dayT(day, from, to);
    const [x, y] = at(t);
    const side = index % 2 ? 1 : -1;
    return items.slice(0, PER_DAY).map((item, n) => {
      const category = item.value?.category;
      const kind: Bloom['kind'] =
        item.slot === 'face' ? 'face' : category === 'moment' ? 'lantern' : (category ?? 'good');
      const way = n === 1 ? -side : side;
      return {
        day,
        kind,
        x: Math.min(396, Math.max(16, x + way * (widthAt(t) / 2 + 14 + (n === 2 ? 26 : 0)))),
        y: y + n * 5,
        scale: (kind === 'face' ? 0.35 : 0.45) + t * (kind === 'face' ? 0.6 : 1.05),
      };
    });
  });
}

/** Closed buds for the days still to come. */
export function buds(
  today: string,
  from: string,
  to: string,
): { x: number; y: number; scale: number }[] {
  const ahead = Math.max(0, Math.min(daysBetween(today, to), 40));
  return Array.from({ length: Math.min(ahead, 8) }, (_, i) => {
    const day = Math.round(((i + 1) * ahead) / Math.min(ahead, 8));
    const t = dayT(today, from, to) - (day / Math.max(1, daysBetween(from, to))) * 0.86;
    const [x, y] = at(t);
    return {
      x: x + (i % 2 ? -1 : 1) * (widthAt(t) / 2 + 11),
      y: y + 4,
      scale: 0.45 + Math.max(0, t) * 0.8,
    };
  });
}

/** Grass either side of the path, as two paths (near and far shade) rather than 300 elements. */
export function grass(): [string, string] {
  const rnd = seeded(7);
  const out: [string[], string[]] = [[], []];
  const samples = Array.from({ length: 61 }, (_, k) => ({
    point: at(k / 60),
    half: widthAt(k / 60) / 2,
  }));
  for (let i = 0; i < 260; i++) {
    const y = rnd(892, 452);
    const x = rnd(412);
    const size = 0.35 + Math.pow((y - 450) / 440, 1.4) * 1.3;
    const onPath = samples.some(
      ({ point, half }) => Math.abs(point[1] - y) < 10 && Math.abs(point[0] - x) < half + 8,
    );
    if (onPath) continue;
    const shade = rnd() > 0.5 ? 1 : 0;
    for (let k = -2; k <= 2; k++) {
      out[shade].push(
        `M${(x + k * 2 * size).toFixed(1)} ${y.toFixed(1)}q${(k * 1.5 * size).toFixed(1)} ${(-6 * size).toFixed(1)} ${(k * 4 * size + rnd(3, -3)).toFixed(1)} ${(-rnd(14, 8) * size).toFixed(1)}`,
      );
    }
  }
  return [out[0].join(''), out[1].join('')];
}
