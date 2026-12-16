import { FALLBACK_PATTERNS, type HapticKind } from '@/lib/motion/haptic-patterns';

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

/** Which haptic a misbaha feedback maps to: light tap, heavy at every 33, success at the target. */
export function hapticFor(feedback: Feedback): HapticKind {
  switch (feedback) {
    case 'light':
      return 'tap';
    case 'milestone':
      return 'heavy';
    case 'target':
      return 'success';
  }
}

/**
 * Vibration pattern in milliseconds for `Vibration.vibrate()` (first number is the pause). It is
 * what the haptics facade vibrates with when `expo-haptics` is missing from the build.
 */
export function vibrationPattern(feedback: Feedback): number | number[] {
  return FALLBACK_PATTERNS[hapticFor(feedback)];
}

/** Splits a count of finished misbaha taps so the screen can show `base + unsent` at once. */
export function shownCount(saved: number, unsent: number, target: number): number {
  return clampCount(saved + unsent, target);
}

/** 0..1 for the progress ring. A zero target is an empty ring, not NaN. */
export function misbahaProgress(count: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(1, Math.max(0, count / target));
}

/** Taps left until the target. */
export function remaining(count: number, target: number): number {
  return Math.max(0, target - count);
}

/**
 * Type size for the dhikr text: a short phrase is shown large, a long one steps down so it
 * keeps to about three lines. Line height stays near 1.75x because Arabic marks need room.
 */
export function dhikrTypography(title: string): { fontSize: number; lineHeight: number } {
  const length = Array.from(title.trim()).length;
  const fontSize = length <= 18 ? 36 : length <= 40 ? 30 : length <= 80 ? 25 : 21;
  return { fontSize, lineHeight: Math.round(fontSize * 1.75) };
}
