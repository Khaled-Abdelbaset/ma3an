/**
 * The decisions of press-and-hold recording, as pure functions. Distances are in dp, measured
 * from where the finger went down, and physical: the message bar keeps the mic on the right in
 * both languages, so "toward the start of the bar" is always to the left (`dx` below zero).
 */

/** Slide this far to the left to throw the recording away. */
export const CANCEL_DISTANCE = 96;
/** Slide this far up to lock the recording and take the finger off. */
export const LOCK_DISTANCE = 72;
/** A press shorter than this is a tap, not a hold. */
export const TAP_MS = 350;
/** Bytes kept free under the size limit, so the file is still under it once closed. */
const SIZE_MARGIN = 16 * 1024;

export type Drag = 'cancel' | 'lock' | 'none';

/** What a slide asks for. The longer direction wins, so a slanted slide is not both. */
export function dragDecision(dx: number, dy: number): Drag {
  const left = -dx;
  const up = -dy;
  if (left >= CANCEL_DISTANCE && left >= up) return 'cancel';
  if (up >= LOCK_DISTANCE && up > left) return 'lock';
  return 'none';
}

/** How far along a slide is, 0 to 1, for the hint to fade and the lock to fill. */
export function dragProgress(dx: number, dy: number): { cancel: number; lock: number } {
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  return { cancel: clamp(-dx / CANCEL_DISTANCE), lock: clamp(-dy / LOCK_DISTANCE) };
}

export type Release = 'tap' | 'short' | 'send';

/**
 * What letting go means. `recordedMs` is null while the microphone has not started yet: there is
 * nothing to send then.
 */
export function releaseDecision(heldMs: number, recordedMs: number | null, minMs: number): Release {
  if (heldMs < TAP_MS) return 'tap';
  return recordedMs === null || recordedMs < minMs ? 'short' : 'send';
}

/** The recording has to stop by itself: it is as long, or as big, as it may be. */
export function reachedLimit(
  durationMs: number,
  bytes: number,
  limits: { maxMs: number; maxBytes: number },
): boolean {
  return durationMs >= limits.maxMs || bytes >= limits.maxBytes - SIZE_MARGIN;
}
