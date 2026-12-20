import {
  CACHE_POLICY,
  PERSISTED_KINDS,
  PRIVATE_META,
  cacheOptions,
  isExpired,
  isPersistable,
} from './policy';

const NOW = new Date(2026, 11, 21, 10, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

describe('cache policy', () => {
  it('matches the approved plan for the main kinds', () => {
    expect(CACHE_POLICY.spaces).toEqual({ staleTime: 30_000, maxAge: 7 * DAY });
    expect(CACHE_POLICY.today).toEqual({ staleTime: 0, maxAge: DAY });
    expect(CACHE_POLICY.history.maxAge).toBe(DAY);
    expect(CACHE_POLICY.members.staleTime).toBe(60_000);
    expect(CACHE_POLICY.profile.staleTime).toBe(10 * 60_000);
  });

  it('keeps data in memory at least as long as it is trusted on disk', () => {
    expect(cacheOptions('spaces').gcTime).toBe(7 * DAY);
    expect(cacheOptions('today').gcTime).toBe(DAY);
    expect(cacheOptions('habit').gcTime).toBeLessThan(DAY);
  });

  it('never writes signed links, forms, settings or the Room to disk', () => {
    for (const kind of ['photo', 'avatar', 'habit', 'settings', 'consents', 'room'] as const) {
      expect(PERSISTED_KINDS).not.toContain(kind);
    }
  });
});

describe('isPersistable', () => {
  it('allows an allowlisted kind', () => {
    expect(isPersistable({ queryKey: ['spaces', 'u1'] }, NOW)).toBe(true);
  });

  it('refuses a kind that is not on the allowlist, and unknown keys', () => {
    expect(isPersistable({ queryKey: ['room', 'u1', 's1'] }, NOW)).toBe(false);
    expect(isPersistable({ queryKey: ['photo', 'a/b.jpg'] }, NOW)).toBe(false);
    expect(isPersistable({ queryKey: ['something-new', 'u1'] }, NOW)).toBe(false);
    expect(isPersistable({ queryKey: [] }, NOW)).toBe(false);
  });

  it('refuses anything marked private, whatever its kind', () => {
    expect(isPersistable({ queryKey: ['spaces', 'u1'], meta: PRIVATE_META }, NOW)).toBe(false);
  });

  it('keeps only the current local day of today', () => {
    expect(isPersistable({ queryKey: ['today', 'u1', 's1', '2026-12-21'] }, NOW)).toBe(true);
    expect(isPersistable({ queryKey: ['today', 'u1', 's1', '2026-12-20'] }, NOW)).toBe(false);
  });

  it('changes the allowed day at local midnight', () => {
    const justAfter = new Date(2026, 11, 22, 0, 0, 1);
    expect(isPersistable({ queryKey: ['today', 'u1', 's1', '2026-12-21'] }, justAfter)).toBe(false);
  });
});

describe('isExpired', () => {
  const now = NOW.getTime();
  it('trusts 7 days for a space list and 24 hours for today', () => {
    expect(isExpired(['spaces', 'u'], now - 6 * DAY, now)).toBe(false);
    expect(isExpired(['spaces', 'u'], now - 8 * DAY, now)).toBe(true);
    expect(isExpired(['today', 'u', 's', 'd'], now - 23 * 60 * 60 * 1000, now)).toBe(false);
    expect(isExpired(['today', 'u', 's', 'd'], now - 25 * 60 * 60 * 1000, now)).toBe(true);
  });

  it('treats a kind with no disk copy as expired', () => {
    expect(isExpired(['photo', 'p'], now, now)).toBe(true);
    expect(isExpired(['unknown'], now, now)).toBe(true);
  });
});
