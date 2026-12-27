/** The decisions behind dragging a bottom sheet down, apart from the gesture so they can be tested. */

/** A downward speed (dp per second) that counts as a flick. */
const FLICK_VELOCITY = 800;
/** A flick shorter than this is a tremble, not a wish to close. */
const FLICK_DISTANCE = 24;
/** Moving back up at this speed means "never mind", however far down the sheet is. */
const RETURN_VELOCITY = -300;
/** How much of the finger's travel a sheet that must stay open shows. */
const HELD_RESISTANCE = 0.2;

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
