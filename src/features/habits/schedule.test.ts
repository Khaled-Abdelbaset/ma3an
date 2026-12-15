import { habitCountsFrom, habitCountsOn } from './schedule';

describe('habitCountsFrom', () => {
  it('starts the day after creation, even late at night', () => {
    expect(habitCountsFrom(new Date(2026, 11, 15, 23, 59))).toBe('2026-12-16');
    expect(habitCountsFrom(new Date(2026, 11, 15, 0, 1))).toBe('2026-12-16');
  });

  it('rolls over month and year ends', () => {
    expect(habitCountsFrom(new Date(2026, 11, 31, 10))).toBe('2027-01-01');
    expect(habitCountsFrom(new Date(2026, 0, 31, 10))).toBe('2026-02-01');
  });

  it('does not count on the creation day but counts afterwards', () => {
    const created = new Date(2026, 11, 15, 12);
    expect(habitCountsOn(created, '2026-12-15')).toBe(false);
    expect(habitCountsOn(created, '2026-12-16')).toBe(true);
    expect(habitCountsOn(created, '2026-12-20')).toBe(true);
  });
});
