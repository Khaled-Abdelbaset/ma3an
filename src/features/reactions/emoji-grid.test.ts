import { REACTION_GROUPS } from './catalog';
import { HEADING_HEIGHT, ROW_HEIGHT, emojiGrid, sectionAt } from './emoji-grid';

const two = [
  { id: 'recent', emojis: ['❤️', '😂', '👍'] },
  { id: 'food', emojis: ['🍔'] },
];

it('puts each title before its rows, in the order given', () => {
  const grid = emojiGrid(two, 2);
  expect(grid.rows.map((row) => row.emojis)).toEqual([null, ['❤️', '😂'], ['👍'], null, ['🍔']]);
  expect(grid.offsets).toEqual([0, 32, 80, 128, 160, 208]);
  expect(grid.starts).toEqual([
    { id: 'recent', offset: 0 },
    { id: 'food', offset: HEADING_HEIGHT + 2 * ROW_HEIGHT },
  ]);
});

it('leaves out an empty section, and titles for search results', () => {
  expect(emojiGrid([{ id: 'recent', emojis: [] }, two[1]], 8).starts).toEqual([
    { id: 'food', offset: 0 },
  ]);
  expect(emojiGrid([two[1]], 8, false).rows).toHaveLength(1);
});

it('knows which group is at the top', () => {
  const { starts } = emojiGrid(two, 2);
  expect(sectionAt(starts, 0)).toBe('recent');
  expect(sectionAt(starts, 120)).toBe('recent');
  expect(sectionAt(starts, 127.5)).toBe('food');
  expect(sectionAt(starts, 9999)).toBe('food');
  expect(sectionAt([], 0)).toBeNull();
});

it('keeps every emoji of the catalog', () => {
  const grid = emojiGrid(REACTION_GROUPS, 8);
  expect(grid.rows.flatMap((row) => row.emojis ?? [])).toEqual(
    REACTION_GROUPS.flatMap((group) => group.emojis),
  );
});
