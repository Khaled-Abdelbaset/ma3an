/** The decisions behind dragging a bottom sheet down, apart from the gesture so they can be tested. */

/** A downward speed (dp per second) that counts as a flick. */
const FLICK_VELOCITY = 800;
/** A flick shorter than this is a tremble, not a wish to close. */
const FLICK_DISTANCE = 24;
/** Moving back up at this speed means "never mind", however far down the sheet is. */
const RETURN_VELOCITY = -300;
/** How much of the finger's travel a sheet that must stay open shows. */
const HELD_RESISTANCE = 0.2;

export type Drag = {
  /** Finger travel at which the sheet started following; null while the list scrolls. */
  origin: number | null;
  /** How far down the finger has pulled the sheet. */
  distance: number;
};

export const NO_DRAG: Drag = { origin: null, distance: 0 };

/**
 * One step of a drag. The sheet only follows while the list is at its top: a finger that first
 * scrolls the list back up starts moving the sheet from where the list arrived there.
 */
export function trackDrag(
  drag: Drag,
  translationY: number,
  scrollOffset: number,
  fromHandle: boolean,
): Drag {
  if (!fromHandle && scrollOffset > 0.5) return NO_DRAG;
  const origin = drag.origin ?? translationY;
  return { origin, distance: Math.max(0, translationY - origin) };
}

/** Where to draw the sheet. One that must stay open gives a little and no more. */
export function dragOffset(distance: number, held: boolean): number {
  return held ? distance * HELD_RESISTANCE : distance;
}

/** Whether letting go closes the sheet or lets it spring back. */
export function closesOnRelease({
  distance,
  velocityY,
  sheetHeight,
  held,
}: {
  distance: number;
  velocityY: number;
  sheetHeight: number;
  held: boolean;
}): boolean {
  if (held || distance <= 0 || velocityY < RETURN_VELOCITY) return false;
  if (velocityY >= FLICK_VELOCITY && distance >= FLICK_DISTANCE) return true;
  return distance >= Math.min(120, Math.max(48, sheetHeight * 0.3));
}
