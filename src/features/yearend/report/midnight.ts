/** MA3-322: the maths of the midnight scene. */

/** Whole seconds until the first moment of `year + 1` on this phone; 0 once it has come. */
export function secondsToMidnight(year: number, now: Date): number {
  return Math.max(0, Math.ceil((new Date(year + 1, 0, 1).getTime() - now.getTime()) / 1000));
}

/** "09", "05:00" or "3:05:00", in Latin digits; the screen translates the digits. */
export function countdownParts(seconds: number): number[] {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return [h, m, s];
  if (m > 0) return [m, s];
  return [s];
}

export type Spark = { dx: number; dy: number; size: number };

/** The sparks of one burst: evenly round, alternating reach so it looks full. */
export function burst(count: number, radius: number): Spark[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const reach = i % 2 === 0 ? radius : radius * 0.65;
    return { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach, size: i % 3 === 0 ? 7 : 5 };
  });
}
