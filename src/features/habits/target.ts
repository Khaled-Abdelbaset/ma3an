import { COUNTER_MAX, COUNTER_MIN, parseTarget } from './validation';

/** Big one-tap goals shown under the stepper (the common tasbeeh counts). */
export const QUICK_TARGETS = [33, 100, 1000] as const;

/** How far one tap on + or − moves: fine below 100, coarser as the goal grows. */
export function stepSize(value: number): number {
  if (value < 100) return 1;
  if (value < 1000) return 10;
  return 100;
}

/** The goal after one tap up (+1) or down (-1), kept inside the allowed range. */
export function stepTarget(current: number, direction: -1 | 1): number {
  // Going down uses the size of the tier just below, so 100 → 99 → ... and 1000 → 990.
  const size = stepSize(direction === 1 ? current : current - 1);
  const next = current + direction * size;
  return Math.min(COUNTER_MAX, Math.max(COUNTER_MIN, next));
}

/** The number the stepper starts from when the field is empty or not a valid number. */
export const DEFAULT_TARGET = 33;

/** Applies a step to what is typed in the goal field (any digits), returning a plain number. */
export function stepFromText(text: string, direction: -1 | 1): number {
  const current = parseTarget(text);
  if (current === null) return DEFAULT_TARGET;
  return stepTarget(Math.min(COUNTER_MAX, Math.max(COUNTER_MIN, current)), direction);
}

export function canStep(text: string, direction: -1 | 1): boolean {
  const current = parseTarget(text);
  if (current === null) return true;
  return direction === 1 ? current < COUNTER_MAX : current > COUNTER_MIN;
}
