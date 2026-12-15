import { initials, tintIndex } from './avatar';

describe('avatar helpers', () => {
  it('takes the first letter of up to two words', () => {
    expect(initials('خالد عبد الباسط')).toBe('خع');
    expect(initials('  Sara ')).toBe('S');
    expect(initials('')).toBe('');
  });

  it('gives the same tint for the same name and stays in range', () => {
    expect(tintIndex('خالد', 6)).toBe(tintIndex('خالد', 6));
    for (const n of ['a', 'سارة', 'Omar', '']) {
      const i = tintIndex(n, 6);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(6);
    }
  });
});
