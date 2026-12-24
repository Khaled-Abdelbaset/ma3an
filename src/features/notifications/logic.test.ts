import {
  deviceTimeZone,
  isEmptyWindow,
  minuteToTime,
  remindableHabits,
  settingsCategories,
  spaceCategories,
  spaceOverrideCount,
  timeToMinute,
  withPreference,
} from './logic';

const SPACE = 'a0000000-0000-4000-8000-000000000001';

describe('spaceCategories', () => {
  it('has no Room messages and keeps the habit reminders', () => {
    expect(spaceCategories()).not.toContain('message');
    expect(spaceCategories()).not.toContain('mood');
    expect(spaceCategories()).toEqual(expect.arrayContaining(['reminders', 'ping']));
  });
});

describe('settingsCategories', () => {
  it('lists only the categories that have a push today', () => {
    expect(settingsCategories()).toEqual([
      'habit_added',
      'habit_finished',
      'reminders',
      'message',
      'ping',
      'mood',
    ]);
  });
});

describe('withPreference', () => {
  it('adds a switch, replaces it, and removes it with null', () => {
    const one = withPreference([], 'habit_added', SPACE, false);
    expect(one).toEqual([{ category: 'habit_added', space_id: SPACE, enabled: false }]);
    const flipped = withPreference(one, 'habit_added', SPACE, true);
    expect(flipped).toEqual([{ category: 'habit_added', space_id: SPACE, enabled: true }]);
    expect(withPreference(flipped, 'habit_added', SPACE, null)).toEqual([]);
  });
  it('keeps other scopes and categories', () => {
    const rows = [
      { category: 'habit_added', space_id: null, enabled: false },
      { category: 'reminders', space_id: SPACE, enabled: false },
    ];
    const next = withPreference(rows, 'habit_added', SPACE, true);
    expect(next).toHaveLength(3);
    expect(spaceOverrideCount(next, SPACE)).toBe(2);
  });
});

describe('minutes and clock', () => {
  it('converts both ways and clamps', () => {
    expect(minuteToTime(1320)).toEqual({ hour: 22, minute: 0 });
    expect(minuteToTime(425)).toEqual({ hour: 7, minute: 5 });
    expect(minuteToTime(5000)).toEqual({ hour: 23, minute: 59 });
    expect(timeToMinute({ hour: 7, minute: 5 })).toBe(425);
  });
  it('flags an empty window and finds a zone', () => {
    expect(isEmptyWindow({ start_minute: 60, end_minute: 60 })).toBe(true);
    expect(isEmptyWindow({ start_minute: 60, end_minute: 61 })).toBe(false);
    expect(deviceTimeZone().length).toBeGreaterThan(0);
  });
});

describe('remindableHabits', () => {
  const habits = [
    { id: 'h1', spaceId: SPACE },
    { id: 'h2', spaceId: 'other' },
  ];
  it('keeps everything when nothing is muted', () => {
    expect(remindableHabits(habits, [])).toEqual(habits);
  });
  it('drops the habits of a muted space only', () => {
    const rows = [{ category: 'reminders', space_id: SPACE, enabled: false }];
    expect(remindableHabits(habits, rows).map((h) => h.id)).toEqual(['h2']);
  });
  it('drops all of them when reminders are off everywhere, unless a space turns them back on', () => {
    const rows = [
      { category: 'reminders', space_id: null, enabled: false },
      { category: 'reminders', space_id: SPACE, enabled: true },
    ];
    expect(remindableHabits(habits, rows).map((h) => h.id)).toEqual(['h1']);
  });
});
