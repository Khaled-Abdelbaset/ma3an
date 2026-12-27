/** The emojis as one long list: each group's title, then its emojis in rows. */

export const HEADING_HEIGHT = 32;
export const ROW_HEIGHT = 48;

export type Section<Id extends string> = { id: Id; emojis: readonly string[] };

export type GridRow<Id extends string> =
  { key: string; section: Id; emojis: null } | { key: string; section: Id; emojis: string[] };

export type Grid<Id extends string> = {
  rows: GridRow<Id>[];
  /** Where each row starts, and after them where the list ends. */
  offsets: number[];
  /** Where each section starts. */
  starts: { id: Id; offset: number }[];
};

export function emojiGrid<Id extends string>(
  sections: readonly Section<Id>[],
  columns: number,
  titled = true,
): Grid<Id> {
  const rows: GridRow<Id>[] = [];
  const offsets = [0];
  const starts: Grid<Id>['starts'] = [];
  const add = (row: GridRow<Id>, height: number) => {
    rows.push(row);
    offsets.push(offsets[offsets.length - 1] + height);
  };
  for (const { id, emojis } of sections) {
    if (emojis.length === 0) continue;
    starts.push({ id, offset: offsets[offsets.length - 1] });
    if (titled) add({ key: id, section: id, emojis: null }, HEADING_HEIGHT);
    for (let i = 0; i < emojis.length; i += columns) {
      add({ key: `${id}-${i}`, section: id, emojis: emojis.slice(i, i + columns) }, ROW_HEIGHT);
    }
  }
  return { rows, offsets, starts };
}

/** The section at the top of the list when it is scrolled to `offset`. */
export function sectionAt<Id extends string>(
  starts: Grid<Id>['starts'],
  offset: number,
): Id | null {
  // A pixel of slack: a scroll to a section can stop a fraction short of it.
  let found = starts[0]?.id ?? null;
  for (const start of starts) {
    if (start.offset > offset + 1) break;
    found = start.id;
  }
  return found;
}
