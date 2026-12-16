import { decidePush, isCategoryEnabled, isMinuteQuiet, isQuietNow, minuteOfDayIn, type PrefRow } from './prefs';

const SPACE = 'a0000000-0000-4000-8000-000000000001';
const OTHER = 'a0000000-0000-4000-8000-000000000002';
const row = (category: string, space_id: string | null, enabled: boolean): PrefRow => ({ category, space_id, enabled });

describe('isCategoryEnabled', () => {
  it('is on when nothing is stored', () => {
    expect(isCategoryEnabled([], 'habit_added', SPACE)).toBe(true);
  });
  it('follows the all-spaces switch', () => {
    expect(isCategoryEnabled([row('habit_added', null, false)], 'habit_added', SPACE)).toBe(false);
  });
  it("lets a space's own switch win over the all-spaces one, both ways", () => {
    const muted = [row('habit_added', null, true), row('habit_added', SPACE, false)];
    expect(isCategoryEnabled(muted, 'habit_added', SPACE)).toBe(false);
    expect(isCategoryEnabled(muted, 'habit_added', OTHER)).toBe(true);
    const only = [row('habit_added', null, false), row('habit_added', SPACE, true)];
    expect(isCategoryEnabled(only, 'habit_added', SPACE)).toBe(true);
    expect(isCategoryEnabled(only, 'habit_added', OTHER)).toBe(false);
  });
  it('keeps categories apart', () => {
    expect(isCategoryEnabled([row('reminders', null, false)], 'habit_added', SPACE)).toBe(true);
  });
});

describe('isMinuteQuiet', () => {
  it('handles a same-day window', () => {
    expect(isMinuteQuiet(600, 540, 660)).toBe(true);
    expect(isMinuteQuiet(660, 540, 660)).toBe(false);
  });
  it('handles a window that crosses midnight', () => {
    expect(isMinuteQuiet(23 * 60, 22 * 60, 7 * 60)).toBe(true);
    expect(isMinuteQuiet(3 * 60, 22 * 60, 7 * 60)).toBe(true);
    expect(isMinuteQuiet(12 * 60, 22 * 60, 7 * 60)).toBe(false);
  });
  it('treats equal start and end as no window', () => {
    expect(isMinuteQuiet(0, 300, 300)).toBe(false);
  });
});

describe('time zones', () => {
  const noonUtc = new Date('2026-12-16T12:00:00Z');
  it('reads the local minute in a zone', () => {
    expect(minuteOfDayIn('UTC', noonUtc)).toBe(720);
    expect(minuteOfDayIn('Africa/Cairo', noonUtc)).toBe(14 * 60); // UTC+2 in winter
  });
  it('returns null for an unknown zone', () => {
    expect(minuteOfDayIn('Mars/Base', noonUtc)).toBeNull();
  });
  it('applies quiet hours in the receiver zone, and never for off or broken settings', () => {
    const quiet = { enabled: true, start_minute: 13 * 60, end_minute: 15 * 60, timezone: 'Africa/Cairo' };
    expect(isQuietNow(quiet, noonUtc)).toBe(true);
    expect(isQuietNow({ ...quiet, timezone: 'UTC' }, noonUtc)).toBe(false);
    expect(isQuietNow({ ...quiet, enabled: false }, noonUtc)).toBe(false);
    expect(isQuietNow({ ...quiet, timezone: 'Mars/Base' }, noonUtc)).toBe(false);
    expect(isQuietNow(null, noonUtc)).toBe(false);
  });
});

describe('decidePush', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  const quiet = { enabled: true, start_minute: 0, end_minute: 1439, timezone: 'UTC' };
  it('sends by default', () => {
    expect(decidePush({ prefs: [], quiet: null, category: 'habit_added', spaceId: SPACE, now })).toBe('send');
  });
  it('says why it did not send', () => {
    const off = [row('habit_added', SPACE, false)];
    expect(decidePush({ prefs: off, quiet, category: 'habit_added', spaceId: SPACE, now })).toBe('category_off');
    expect(decidePush({ prefs: [], quiet, category: 'habit_added', spaceId: SPACE, now })).toBe('quiet_hours');
  });
});
