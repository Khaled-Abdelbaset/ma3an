import { toLocalDateString } from './date';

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
