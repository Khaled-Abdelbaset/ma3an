import type { Status } from '../types';
import { byDay, isBefore, lastOf, monthGrid, monthOf, monthRange, shiftMonth } from './logic';

const row = (user_id: string, day: string, created_at: string, preset_id = 'happy') =>
  ({ id: created_at, user_id, day, created_at, preset_id }) as Status;

it('moves over a year boundary', () => {
  expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
  expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
  expect(monthOf(new Date(2026, 11, 24))).toEqual({ year: 2026, month: 12 });
  expect(isBefore({ year: 2026, month: 12 }, { year: 2027, month: 1 })).toBe(true);
  expect(isBefore({ year: 2027, month: 1 }, { year: 2027, month: 1 })).toBe(false);
});

it('gives the first and last day of a month, leap years too', () => {
  expect(monthRange({ year: 2028, month: 2 })).toEqual({
    first: '2028-02-01',
    last: '2028-02-29',
  });
});

it('lays the month out in weeks starting on Saturday', () => {
  // 1 December 2026 is a Tuesday: Saturday, Sunday and Monday are empty.
  const grid = monthGrid({ year: 2026, month: 12 });
  expect(grid[0]).toEqual([null, null, null, 1, 2, 3, 4]);
  expect(grid.every((week) => week.length === 7)).toBe(true);
  expect(grid.flat().filter((d) => d !== null)).toHaveLength(31);
});

it('keeps each day oldest first and leaves out people who are not in the Room', () => {
  const rows = [
    row('a', '2026-12-02', '2026-12-02T20:00:00Z', 'sad'),
    row('a', '2026-12-02', '2026-12-02T08:00:00Z'),
    row('gone', '2026-12-02', '2026-12-02T09:00:00Z'),
    row('b', '2026-12-03', '2026-12-03T09:00:00Z'),
  ];
  const days = byDay(rows, ['a', 'b']);
  expect(days.get('2026-12-02')?.map((r) => r.user_id)).toEqual(['a', 'a']);
  expect(lastOf(days.get('2026-12-02'), 'a')?.preset_id).toBe('sad');
  expect(lastOf(days.get('2026-12-02'), 'b')).toBeUndefined();
  expect(lastOf(days.get('2026-12-09'), 'a')).toBeUndefined();
});
