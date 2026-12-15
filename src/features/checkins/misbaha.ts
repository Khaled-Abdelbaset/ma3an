import { clampCount } from './logic';

/** Every this many counts the misbaha gives a stronger vibration (F13). */
export const MILESTONE = 33;

export type Feedback = 'light' | 'milestone' | 'target';

/** The change a tap can really make: the count never leaves 0..target. */
export function effectiveDelta(count: number, delta: number, target: number): number {
  return clampCount(count + delta, target) - count;
}

/**
 * Which vibration a tap deserves. A tap that adds 1 and lands on the target is the strongest,
 * on a multiple of 33 it is stronger than a normal tap. Anything else (undo, nothing changed) is
 * silent for milestones and light otherwise.
 */
export function feedbackFor(before: number, after: number, target: number): Feedback | null {
  if (after === before) return null;
  if (after > before && after >= target) return 'target';
  if (after > before && after % MILESTONE === 0) return 'milestone';
  return 'light';
}

/** Vibration pattern in milliseconds for `Vibration.vibrate()` (first number is the pause). */
export function vibrationPattern(feedback: Feedback): number | number[] {
  switch (feedback) {
    case 'light':
      return 12;
    case 'milestone':
      return 70;
    case 'target':
      return [0, 120, 80, 220];
  }
}

/** Splits a count of finished misbaha taps so the screen can show `base + unsent` at once. */
export function shownCount(saved: number, unsent: number, target: number): number {
  return clampCount(saved + unsent, target);
}
