import { Motion } from '@/constants/theme';

/** Gap between one block's entrance and the next. */
export const STAGGER_MS = 70;
/** The blocks stop staggering after this many, so a long form never feels slow. */
const MAX_STAGGERED = 5;

/**
 * Timing for the `index`-th block of a screen entrance. With reduced motion everything shows at
 * once (no delay, no duration), as docs/DESIGN.md asks.
 */
export function entranceTiming(index: number, reduceMotion: boolean) {
  if (reduceMotion) return { delay: 0, duration: 0 };
  const step = Math.min(Math.max(0, Math.floor(index)), MAX_STAGGERED);
  return { delay: step * STAGGER_MS, duration: Motion.slow };
}
