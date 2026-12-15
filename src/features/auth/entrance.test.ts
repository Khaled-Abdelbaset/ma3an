import { entranceTiming, STAGGER_MS } from './entrance';

describe('entranceTiming', () => {
  it('staggers blocks by index', () => {
    expect(entranceTiming(0, false).delay).toBe(0);
    expect(entranceTiming(2, false).delay).toBe(2 * STAGGER_MS);
  });

  it('caps the delay for long screens', () => {
    expect(entranceTiming(50, false).delay).toBe(5 * STAGGER_MS);
    expect(entranceTiming(-3, false).delay).toBe(0);
  });

  it('shows everything at once with reduced motion', () => {
    expect(entranceTiming(4, true)).toEqual({ delay: 0, duration: 0 });
  });
});
