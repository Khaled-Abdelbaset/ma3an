/**
 * Pure rules of the habit sections on the space screen (R12, #40): which habits come first,
 * whether a section is folded, and how many rows a long section shows.
 */

/** Not-done habits first, done ones sink to the bottom; order inside each group is kept. */
export function notDoneFirst<T extends { id: string }>(habits: T[], doneIds: Set<string>): T[] {
  return [...habits.filter((h) => !doneIds.has(h.id)), ...habits.filter((h) => doneIds.has(h.id))];
}

/** Folded choices by section id, remembered per space. */
export type SectionChoices = Record<string, boolean>;

/** A fully done section folds by itself; a choice the person made always wins. */
export function isSectionCollapsed(
  choices: SectionChoices,
  sectionId: string,
  done: number,
  total: number,
): boolean {
  const chosen = choices[sectionId];
  if (typeof chosen === 'boolean') return chosen;
  return total > 0 && done === total;
}

/** Reads the stored JSON; anything unreadable means "no choices". */
export function parseSectionChoices(raw: string | null): SectionChoices {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    const out: SectionChoices = {};
    for (const [key, v] of Object.entries(value)) if (typeof v === 'boolean') out[key] = v;
    return out;
  } catch {
    return {};
  }
}

export const SECTION_FIRST_ROWS = 8;
export const SECTION_MORE_ROWS = 5;

/** How many rows to draw when `extra` more were asked for; a short section shows all. */
export function visibleRows(total: number, extra: number): number {
  if (total <= SECTION_FIRST_ROWS + 2) return total;
  return Math.min(total, SECTION_FIRST_ROWS + extra);
}

/** How many more rows the "show more" button reveals (at most the usual 5). */
export function moreRows(total: number, extra: number): number {
  return Math.min(SECTION_MORE_ROWS, Math.max(0, total - visibleRows(total, extra)));
}
