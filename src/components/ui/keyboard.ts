/** Pure maths for keeping a focused field visible; no React so it is easy to test. */

/**
 * Where to scroll so a field is fully visible.
 *
 * `fieldTop` is the field's top edge in scroll-content coordinates, `scrollY` the current offset
 * and `viewportHeight` the height of the visible scroll area (already shrunk by the keyboard).
 * Returns the new offset, or `null` when the field is already visible. `margin` is the breathing
 * room kept around the field.
 */
export function revealOffset(
  fieldTop: number,
  fieldHeight: number,
  scrollY: number,
  viewportHeight: number,
  margin = 24,
): number | null {
  const top = fieldTop - margin;
  const bottom = fieldTop + fieldHeight + margin;
  if (top < scrollY) return Math.max(0, top);
  if (bottom > scrollY + viewportHeight) return Math.max(0, bottom - viewportHeight);
  return null;
}
