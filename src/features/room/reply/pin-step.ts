/** The pin a tap on the bar goes to, and the one after it: newest pin first, then round again. */
export function pinStep(
  ids: readonly string[],
  next: string | null,
): { at: number; after: string } {
  const at = Math.max(0, next === null ? 0 : ids.indexOf(next));
  return { at, after: ids[(at + 1) % ids.length] ?? '' };
}
