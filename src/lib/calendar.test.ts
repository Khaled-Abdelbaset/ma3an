import {
  clampDay,
  clampMonth,
  daysInMonth,
  monthCells,
  shiftMonth,
  swipeStep,
  toDay,
  WEEK_DAYS,
  wheelIndex,
  yearsBetween,
} from './calendar';

describe('calendar', () => {
  it('starts the week on Saturday', () => {
    expect(WEEK_DAYS).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });

  it('writes a day as YYYY-MM-DD', () => {
    expect(toDay(2026, 3, 5)).toBe('2026-03-05');
  });

  it('lays a month out on six Saturday weeks', () => {
    // 1 December 2026 is a Tuesday: three empty cells before it.
    const cells = monthCells({ year: 2026, month: 12 });
    expect(cells).toHaveLength(42);
    expect(cells.slice(0, 5)).toEqual([null, null, null, 1, 2]);
    expect(cells.filter((c) => c !== null)).toHaveLength(31);
  });

  it('knows leap years', () => {
    expect(daysInMonth({ year: 2028, month: 2 })).toBe(29);
    expect(daysInMonth({ year: 2100, month: 2 })).toBe(28);
  });

  it('keeps days and months inside the limits', () => {
    expect(clampDay('2020-01-01', '2026-12-26', '2100-12-31')).toBe('2026-12-26');
    expect(clampMonth({ year: 2026, month: 1 }, '2026-12-26', '2100-12-31')).toEqual({
      year: 2026,
      month: 12,
    });
  });

  it('turns over the year', () => {
    const limits = ['1900-01-01', '2100-12-31'] as const;
    expect(shiftMonth({ year: 2026, month: 12 }, 1, ...limits)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1, ...limits)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth({ year: 1900, month: 1 }, -1, ...limits)).toEqual({ year: 1900, month: 1 });
  });

  it('lists the allowed years', () => {
    expect(yearsBetween('2024-05-01', '2026-01-01')).toEqual([2024, 2025, 2026]);
  });

  it('turns the page with the reading direction', () => {
    expect(swipeStep(-80, 0, false)).toBe(1);
    expect(swipeStep(80, 0, false)).toBe(-1);
    expect(swipeStep(80, 0, true)).toBe(1);
    expect(swipeStep(20, 0, true)).toBe(0);
    expect(swipeStep(60, 90, true)).toBe(0);
  });

  it('finds the row in the middle of a wheel', () => {
    expect(wheelIndex(0, 52, 12)).toBe(0);
    expect(wheelIndex(130, 52, 12)).toBe(3);
    expect(wheelIndex(-10, 52, 12)).toBe(0);
    expect(wheelIndex(9999, 52, 12)).toBe(11);
  });
});
