import { setActiveLanguage } from '@/i18n';

import {
  parseRemindAt,
  sameTime,
  stepHour,
  stepMinute,
  toRemindAt,
  formatReminderTime,
  from12Hour,
  parseTimePart,
  to12Hour,
  togglePeriod,
  withMinute,
} from './time';

describe('parseRemindAt', () => {
  it('reads Postgres time values', () => {
    expect(parseRemindAt('09:00:00')).toEqual({ hour: 9, minute: 0 });
    expect(parseRemindAt('21:35')).toEqual({ hour: 21, minute: 35 });
    expect(parseRemindAt('07:05:00.000')).toEqual({ hour: 7, minute: 5 });
  });
  it('returns null for nothing or garbage', () => {
    expect(parseRemindAt(null)).toBeNull();
    expect(parseRemindAt(undefined)).toBeNull();
    expect(parseRemindAt('')).toBeNull();
    expect(parseRemindAt('25:00:00')).toBeNull();
    expect(parseRemindAt('12:60')).toBeNull();
    expect(parseRemindAt('noon')).toBeNull();
  });
});

describe('toRemindAt', () => {
  it('pads and zeroes the seconds', () => {
    expect(toRemindAt({ hour: 7, minute: 5 })).toBe('07:05:00');
    expect(toRemindAt({ hour: 0, minute: 0 })).toBe('00:00:00');
  });
  it('maps no reminder to null', () => {
    expect(toRemindAt(null)).toBeNull();
  });
  it('round-trips', () => {
    expect(parseRemindAt(toRemindAt({ hour: 23, minute: 55 }))).toEqual({ hour: 23, minute: 55 });
  });
});

describe('stepping', () => {
  it('wraps the hour', () => {
    expect(stepHour({ hour: 23, minute: 10 }, 1)).toEqual({ hour: 0, minute: 10 });
    expect(stepHour({ hour: 0, minute: 10 }, -1)).toEqual({ hour: 23, minute: 10 });
  });
  it('steps minutes by 5 and wraps without touching the hour', () => {
    expect(stepMinute({ hour: 9, minute: 55 }, 1)).toEqual({ hour: 9, minute: 0 });
    expect(stepMinute({ hour: 9, minute: 0 }, -1)).toEqual({ hour: 9, minute: 55 });
  });
  it('snaps an odd minute to the grid first', () => {
    expect(stepMinute({ hour: 9, minute: 7 }, 1)).toEqual({ hour: 9, minute: 10 });
  });
});

describe('sameTime', () => {
  it('compares times and nulls', () => {
    expect(sameTime({ hour: 1, minute: 2 }, { hour: 1, minute: 2 })).toBe(true);
    expect(sameTime({ hour: 1, minute: 2 }, { hour: 1, minute: 3 })).toBe(false);
    expect(sameTime(null, null)).toBe(true);
    expect(sameTime(null, { hour: 1, minute: 2 })).toBe(false);
  });
});

describe('formatReminderTime', () => {
  afterEach(() => setActiveLanguage('ar'));

  it('shows 12-hour time in English', () => {
    setActiveLanguage('en');
    expect(formatReminderTime({ hour: 0, minute: 5 })).toBe('12:05 AM');
    expect(formatReminderTime({ hour: 21, minute: 30 })).toBe('9:30 PM');
  });
  it('shows Arabic digits and ص/م in Arabic', () => {
    setActiveLanguage('ar');
    expect(formatReminderTime({ hour: 9, minute: 0 })).toBe('٩:٠٠ ص');
  });
});

describe('typed time parts', () => {
  it('accepts Arabic and Latin digits inside the range', () => {
    expect(parseTimePart('7', 0, 59)).toBe(7);
    expect(parseTimePart('٤٥', 0, 59)).toBe(45);
    expect(parseTimePart('59', 0, 59)).toBe(59);
  });
  it('rejects empty, out of range and non-numbers', () => {
    expect(parseTimePart('', 0, 59)).toBeNull();
    expect(parseTimePart('60', 0, 59)).toBeNull();
    expect(parseTimePart('0', 1, 12)).toBeNull();
    expect(parseTimePart('1a', 0, 59)).toBeNull();
    expect(parseTimePart('123', 0, 999)).toBeNull();
  });
  it('sets any minute, not only multiples of 5', () => {
    expect(withMinute({ hour: 8, minute: 0 }, 17)).toEqual({ hour: 8, minute: 17 });
    expect(withMinute({ hour: 8, minute: 0 }, 99)).toEqual({ hour: 8, minute: 59 });
  });
  it('then steps by 5 from a typed minute', () => {
    expect(stepMinute({ hour: 8, minute: 17 }, 1)).toEqual({ hour: 8, minute: 20 });
  });
});

describe('12-hour reading', () => {
  it('maps 24h to 12h and back', () => {
    expect(to12Hour(0)).toEqual({ hour12: 12, pm: false });
    expect(to12Hour(12)).toEqual({ hour12: 12, pm: true });
    expect(to12Hour(21)).toEqual({ hour12: 9, pm: true });
    for (let h = 0; h < 24; h++) {
      const { hour12, pm } = to12Hour(h);
      expect(from12Hour(hour12, pm)).toBe(h);
    }
  });
  it('toggles AM/PM without changing the minute', () => {
    expect(togglePeriod({ hour: 9, minute: 30 })).toEqual({ hour: 21, minute: 30 });
    expect(togglePeriod({ hour: 21, minute: 30 })).toEqual({ hour: 9, minute: 30 });
  });
  it('formats on a 24-hour clock', () => {
    expect(formatReminderTime({ hour: 9, minute: 5 }, '24h')).toBe('٠٩:٠٥');
    setActiveLanguage('en');
    expect(formatReminderTime({ hour: 9, minute: 5 }, '24h')).toBe('09:05');
    setActiveLanguage('ar');
  });
});
