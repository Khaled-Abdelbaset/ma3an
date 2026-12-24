/** At most this many stickers move at once (docs/STICKERS.md, performance rules). */
export const PLAYING_MAX = 3;

let playing = 0;

/** A turn to move, or null when enough already are. Calling the result gives the turn back. */
export function takePlaySlot(): (() => void) | null {
  if (playing >= PLAYING_MAX) return null;
  playing += 1;
  let held = true;
  return () => {
    if (held) playing -= 1;
    held = false;
  };
}
