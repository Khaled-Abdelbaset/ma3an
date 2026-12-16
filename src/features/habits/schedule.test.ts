import {
  habitCountsFrom,
  habitCountsOn,
  EVERY_DAY,
  daysFromMask,
  dueHabits,
  habitCountsToday,
  habitScheduledOn,
  isEveryDay,
  maskFromDays,
  normalizeMask,
  scheduleToStore,
  toggleDay,
  weekdayOfDay,
} from './schedule';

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

// 2026-12-18 is a Friday (5); 2026-12-19 a Saturday (6); 2026-12-20 a Sunday (0).
describe('weekdayOfDay', () => {
  it('reads the local weekday of a day string', () => {
    expect(weekdayOfDay('2026-12-18')).toBe(5);
    expect(weekdayOfDay('2026-12-20')).toBe(0);
    expect(weekdayOfDay('2027-01-01')).toBe(5);
  });
});

describe('masks', () => {
  it('round-trips weekdays', () => {
    expect(maskFromDays([5])).toBe(32);
    expect(maskFromDays([0, 1, 2, 3, 4, 5, 6])).toBe(EVERY_DAY);
    expect(daysFromMask(32)).toEqual([5]);
    expect(daysFromMask(EVERY_DAY)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('ignores bad weekdays and duplicates', () => {
    expect(maskFromDays([5, 5, 9, -1, 1.5])).toBe(32);
  });
  it('treats a missing or invalid stored mask as every day', () => {
    expect(normalizeMask(undefined)).toBe(EVERY_DAY);
    expect(normalizeMask(null)).toBe(EVERY_DAY);
    expect(normalizeMask(0)).toBe(EVERY_DAY);
    expect(normalizeMask(200)).toBe(EVERY_DAY);
    expect(isEveryDay(127)).toBe(true);
    expect(isEveryDay(32)).toBe(false);
  });
  it('never lets the last day be switched off', () => {
    expect(toggleDay(32, 5)).toBe(32);
    expect(toggleDay(32, 0)).toBe(33);
    expect(toggleDay(EVERY_DAY, 3)).toBe(EVERY_DAY & ~(1 << 3));
  });
});

describe('habitScheduledOn', () => {
  it('is every day for old habits without the columns', () => {
    expect(habitScheduledOn({}, '2026-12-18')).toBe(true);
    expect(habitScheduledOn({ days: null }, '2026-12-19')).toBe(true);
  });
  it('is only on the chosen weekdays', () => {
    const friday = { days: 32, days_from: null };
    expect(habitScheduledOn(friday, '2026-12-18')).toBe(true);
    expect(habitScheduledOn(friday, '2026-12-19')).toBe(false);
    expect(habitScheduledOn(friday, '2026-12-25')).toBe(true);
  });
  it('applies the schedule only from days_from', () => {
    const habit = { days: 32, days_from: '2026-12-20' };
    expect(habitScheduledOn(habit, '2026-12-19')).toBe(true); // Saturday, before the change
    expect(habitScheduledOn(habit, '2026-12-21')).toBe(false); // Monday, after
    expect(habitScheduledOn(habit, '2026-12-25')).toBe(true); // Friday, after
  });
});

describe('habitCountsToday', () => {
  const created = new Date(2026, 11, 10, 9);
  it('needs both the next-day rule and a scheduled day', () => {
    const friday = { created_at: created, days: 32, days_from: null };
    expect(habitCountsToday(friday, '2026-12-18')).toBe(true);
    expect(habitCountsToday(friday, '2026-12-19')).toBe(false);
    const madeOnFriday = { created_at: new Date(2026, 11, 18, 9), days: 32, days_from: null };
    expect(habitCountsToday(madeOnFriday, '2026-12-18')).toBe(false);
    expect(habitCountsToday(madeOnFriday, '2026-12-25')).toBe(true);
  });
});

describe('dueHabits', () => {
  it('keeps the habits that are due, in order', () => {
    const list = [
      { id: 'a', days: 127 },
      { id: 'b', days: 32 },
      { id: 'c', days: 1 },
    ];
    expect(dueHabits(list, '2026-12-18').map((h) => h.id)).toEqual(['a', 'b']);
    expect(dueHabits(list, '2026-12-20').map((h) => h.id)).toEqual(['a', 'c']);
  });
});

describe('scheduleToStore', () => {
  it('stores a new habit with no start day', () => {
    expect(scheduleToStore(32, null, '2026-12-16')).toEqual({ days: 32, days_from: null });
  });
  it('starts a changed schedule tomorrow, across a month end', () => {
    expect(scheduleToStore(32, { days: 127, days_from: null }, '2026-12-16')).toEqual({
      days: 32,
      days_from: '2026-12-17',
    });
    expect(scheduleToStore(32, { days: 127, days_from: null }, '2026-12-31').days_from).toBe(
      '2027-01-01',
    );
  });
  it('keeps the start day when nothing changed', () => {
    expect(scheduleToStore(32, { days: 32, days_from: '2026-12-10' }, '2026-12-16')).toEqual({
      days: 32,
      days_from: '2026-12-10',
    });
  });
});
