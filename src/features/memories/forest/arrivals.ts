/** More than this at once is a phone catching up, not a new leaf to watch. */
const MOST = 3;

/**
 * The memories not seen on this visit before, to grow in front of the eye. `known` is null on the
 * first look, which grows nothing.
 */
export function arrivals<T extends { id: string }>(
  known: ReadonlySet<string> | null,
  memories: readonly T[],
): T[] {
  if (!known) return [];
  const fresh = memories.filter((m) => !known.has(m.id));
  return fresh.length > MOST ? [] : fresh;
}
