/** The decisions behind dragging a bottom sheet, apart from the gesture so they can be tested. */

/** A downward speed (dp per second) that counts as a flick. */
const FLICK_VELOCITY = 800;
/** A flick shorter than this is a tremble, not a wish to move on. */
const FLICK_DISTANCE = 24;
/** Moving back up at this speed means "up", however far down the sheet is. */
const RETURN_VELOCITY = -300;
/** How much of the finger's travel a sheet that must stay open shows. */
const HELD_RESISTANCE = 0.2;
/** How much of the window a tall sheet covers when it rests half way. */
const HALF_SHARE = 0.5;
/** A half stop closer than this to full height is not worth stopping at. */
const MIN_HALF_STEP = 120;

/** Where an open sheet rests. */
export type Stop = 'full' | 'half';

/**
 * How far below full height the half stop is, or null for a sheet too short to have one.
 * Positions here are dp below full height: 0 is fully open.
 */
export function halfOffset(sheetHeight: number, windowHeight: number): number | null {
  const offset = sheetHeight - windowHeight * HALF_SHARE;
  return offset >= MIN_HALF_STEP ? offset : null;
}

/**
 * Where to draw the sheet while a finger holds it: with the finger, never above full height.
 * One that must stay open gives a little and no more.
 */
export function dragPosition(rest: number, translationY: number, held: boolean): number {
  const travel = held ? translationY * HELD_RESISTANCE : translationY;
  return Math.max(0, rest + travel);
}

/** Where the sheet goes when the finger lets go of it. */
export function settle({
  position,
  velocityY,
  from,
  half,
  sheetHeight,
  held,
}: {
  position: number;
  velocityY: number;
  /** The stop the drag started at. */
  from: Stop;
  half: number | null;
  sheetHeight: number;
  held: boolean;
}): Stop | 'close' {
  if (held) return from;
  const moved = position - (from === 'half' ? (half ?? 0) : 0);

  // A flick goes to the next stop the way it is heading.
  if (velocityY >= FLICK_VELOCITY && moved >= FLICK_DISTANCE) {
    return half !== null && position < half ? 'half' : 'close';
  }
  if (velocityY <= RETURN_VELOCITY) {
    return half !== null && position > half ? 'half' : 'full';
  }

  // Let go gently: far enough under the lowest stop closes, otherwise the nearest stop.
  const lowest = half ?? 0;
  const enough = Math.min(120, Math.max(48, (sheetHeight - lowest) * 0.3));
  if (position - lowest >= enough) return 'close';
  return half !== null && position > half / 2 ? 'half' : 'full';
}
