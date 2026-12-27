import {
  canDeleteSpace,
  computeProgress,
  formatInviteCode,
  hasMissingMembers,
  memberDoneToday,
  isInvitable,
  memberCountLabel,
  normalizeInviteCode,
  shareMessage,
  spaceErrorMessage,
  validateInviteCode,
  validateSpaceName,
} from './logic';

describe('validateSpaceName', () => {
  it('rejects empty and blank names', () => {
    expect(validateSpaceName('')).toBeDefined();
    expect(validateSpaceName('   ')).toBeDefined();
  });
  it('rejects names over 60 characters', () => {
    expect(validateSpaceName('ا'.repeat(61))).toBeDefined();
    expect(validateSpaceName('ا'.repeat(60))).toBeUndefined();
  });
  it('accepts a normal name', () => {
    expect(validateSpaceName('  معًا  ')).toBeUndefined();
  });
});

describe('invite codes', () => {
  it('normalizes case, spaces and dashes', () => {
    expect(normalizeInviteCode(' ab3-k9z ')).toBe('AB3K9Z');
    expect(normalizeInviteCode('ab3 k9z')).toBe('AB3K9Z');
  });
  it('validates length and characters', () => {
    expect(validateInviteCode('')).toBeDefined();
    expect(validateInviteCode('ABC12')).toBeDefined();
    expect(validateInviteCode('ABC12!')).toBeDefined();
    expect(validateInviteCode('abc 123')).toBeUndefined();
  });
  it('formats and shares the code', () => {
    expect(formatInviteCode('ABC123')).toBe('ABC 123');
    expect(shareMessage('ABC123', 'العيلة')).toContain('ABC123');
    expect(shareMessage('ABC123', 'العيلة')).toContain('العيلة');
  });
});

describe('space rules for display', () => {
  it('only couple and group can be invited to', () => {
    expect(isInvitable('personal')).toBe(false);
    expect(isInvitable('couple')).toBe(true);
    expect(isInvitable('group')).toBe(true);
  });
  it('detects missing members', () => {
    expect(hasMissingMembers(1, 2)).toBe(true);
    expect(hasMissingMembers(10, 10)).toBe(false);
  });
  it('writes member counts in Arabic digits', () => {
    expect(memberCountLabel(2, 10)).toBe('٢ من ١٠ أشخاص');
    expect(memberCountLabel(1, 1)).toBe('شخص واحد');
  });
});

describe('computeProgress', () => {
  const DAY = '2026-12-15';
  const old = '2026-12-01T09:00:00';
  const habit = (id: string, created_at = old) => ({ id, created_at });
  const member = (user_id: string, joined_at = old) => ({ user_id, joined_at });
  const done = (habit_id: string, user_id: string) => ({
    habit_id,
    user_id,
    completed_at: '2026-12-15T07:40:00Z',
  });

  it('counts a habit only when every member finished it', () => {
    const result = computeProgress(
      [habit('h1'), habit('h2')],
      [member('a'), member('b')],
      [done('h1', 'a'), done('h1', 'b'), done('h2', 'a')],
      DAY,
    );
    expect(result).toEqual({ done: 1, total: 2 });
  });
  it('ignores rows that are not completed', () => {
    const result = computeProgress(
      [habit('h1')],
      [member('a')],
      [{ habit_id: 'h1', user_id: 'a', completed_at: null }],
      DAY,
    );
    expect(result).toEqual({ done: 0, total: 1 });
  });
  it('works for a personal space and for no habits', () => {
    expect(computeProgress([habit('h1')], [member('a')], [done('h1', 'a')], DAY)).toEqual({
      done: 1,
      total: 1,
    });
    expect(computeProgress([], [member('a')], [], DAY)).toEqual({ done: 0, total: 0 });
  });
  it('counts a habit from the day it is added, even late at night', () => {
    const habits = [habit('h1'), habit('h2', '2026-12-15T23:59:00')];
    const checkins = [done('h1', 'a')];
    expect(computeProgress(habits, [member('a')], checkins, DAY)).toEqual({ done: 1, total: 2 });
    expect(computeProgress(habits, [member('a')], checkins, '2026-12-14')).toEqual({
      done: 1,
      total: 1,
    });
  });
  it('does not wait for a member who joined today until tomorrow', () => {
    const members = [member('a'), member('b', '2026-12-15T10:00:00')];
    const checkins = [done('h1', 'a')];
    expect(computeProgress([habit('h1')], members, checkins, DAY)).toEqual({ done: 1, total: 1 });
    expect(computeProgress([habit('h1')], members, checkins, '2026-12-16')).toEqual({
      done: 0,
      total: 1,
    });
  });
});

describe('spaceErrorMessage', () => {
  it('gives each join error its own message', () => {
    const messages = ['invalid_code', 'already_member', 'space_full'].map((message) =>
      spaceErrorMessage({ message }),
    );
    expect(new Set(messages).size).toBe(3);
  });
  it('falls back to a generic message', () => {
    expect(spaceErrorMessage({ message: 'boom' })).toContain('حصلت حاجة غريبة');
    expect(spaceErrorMessage(null)).toContain('حصلت حاجة غريبة');
  });
  it('detects network failures', () => {
    expect(spaceErrorMessage({ message: 'Network request failed' })).toContain('مفيش نت');
  });
});

describe('computeProgress with repeat days (P4)', () => {
  const old = '2026-12-01T09:00:00';
  const member = { user_id: 'a', joined_at: old };
  const fridayOnly = { id: 'f', created_at: old, days: 1 << 5, days_from: null };
  const daily = { id: 'd', created_at: old };

  it('leaves a habit that is not scheduled today out of the total', () => {
    // 2026-12-17 is a Thursday.
    expect(computeProgress([fridayOnly, daily], [member], [], '2026-12-17')).toEqual({
      done: 0,
      total: 1,
    });
    expect(computeProgress([fridayOnly, daily], [member], [], '2026-12-18')).toEqual({
      done: 0,
      total: 2,
    });
  });
});

describe('canDeleteSpace', () => {
  it('lets only the owner delete the space', () => {
    expect(canDeleteSpace(true)).toBe(true);
    expect(canDeleteSpace(false)).toBe(false);
  });
});

describe('memberDoneToday', () => {
  const day = '2026-12-16';
  const habits = [
    { id: 'h1', created_at: '2026-12-01T08:00:00Z' },
    { id: 'h2', created_at: '2026-12-01T08:00:00Z' },
  ] as Parameters<typeof memberDoneToday>[0];
  const rows = [
    { habit_id: 'h1', user_id: 'her', completed_at: '2026-12-16T07:00:00Z' },
    { habit_id: 'h2', user_id: 'her', completed_at: null },
    { habit_id: 'h2', user_id: 'me', completed_at: '2026-12-16T07:00:00Z' },
  ];
  it('counts only that member finished habits', () => {
    expect(memberDoneToday(habits, 'her', rows, day)).toBe(1);
    expect(memberDoneToday(habits, 'me', rows, day)).toBe(1);
    expect(memberDoneToday(habits, 'nobody', rows, day)).toBe(0);
  });
});
