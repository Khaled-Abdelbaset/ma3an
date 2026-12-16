import { setActiveLanguage } from '@/i18n/core';

import { formatClockTime, toLocalDateString } from './date';

describe('toLocalDateString', () => {
  it('formats a local date as YYYY-MM-DD with zero padding', () => {
    expect(toLocalDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toLocalDateString(new Date(2026, 11, 31))).toBe('2026-12-31');
  });

  it('uses the local calendar day, not the UTC day', () => {
    // 00:30 and 23:30 local time are the same local day regardless of time zone offset.
    expect(toLocalDateString(new Date(2026, 5, 15, 0, 30))).toBe('2026-06-15');
    expect(toLocalDateString(new Date(2026, 5, 15, 23, 30))).toBe('2026-06-15');
  });

  it('defaults to today', () => {
    expect(toLocalDateString()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('formatClockTime', () => {
  afterEach(() => setActiveLanguage('ar'));

  it('writes Arabic digits and ص/م in Arabic', () => {
    expect(formatClockTime(new Date(2026, 0, 5, 7, 40))).toBe('٧:٤٠ ص');
    expect(formatClockTime(new Date(2026, 0, 5, 0, 5))).toBe('١٢:٠٥ ص');
    expect(formatClockTime(new Date(2026, 0, 5, 19, 0))).toBe('٧:٠٠ م');
  });

  it('writes Latin digits and AM/PM in English', () => {
    setActiveLanguage('en');
    expect(formatClockTime(new Date(2026, 0, 5, 7, 40))).toBe('7:40 AM');
    expect(formatClockTime(new Date(2026, 0, 5, 12, 0))).toBe('12:00 PM');
  });

  it('writes a padded 24-hour time without AM/PM when asked', () => {
    expect(formatClockTime(new Date(2026, 0, 5, 7, 40), '24h')).toBe('٠٧:٤٠');
    setActiveLanguage('en');
    expect(formatClockTime(new Date(2026, 0, 5, 19, 5), '24h')).toBe('19:05');
    expect(formatClockTime(new Date(2026, 0, 5, 0, 0), '24h')).toBe('00:00');
  });
});
