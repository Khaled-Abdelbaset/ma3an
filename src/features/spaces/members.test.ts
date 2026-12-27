import { canRemoveMember, leaveWarning, sortMembers, spaceErrorMessage } from './logic';

const m = (userId: string, role: string, joinedAt: string) => ({ userId, role, joinedAt });

test('owner is listed first, then members by join time', () => {
  const sorted = sortMembers([
    m('c', 'member', '2026-01-03'),
    m('a', 'owner', '2026-01-05'),
    m('b', 'member', '2026-01-02'),
  ]);
  expect(sorted.map((x) => x.userId)).toEqual(['a', 'b', 'c']);
});

test('sortMembers does not mutate its input', () => {
  const input = [m('b', 'member', '2'), m('a', 'owner', '1')];
  sortMembers(input);
  expect(input[0].userId).toBe('b');
});

test('only the owner can remove, and never themself', () => {
  expect(canRemoveMember(true, 'me', 'other')).toBe(true);
  expect(canRemoveMember(true, 'me', 'me')).toBe(false);
  expect(canRemoveMember(false, 'me', 'other')).toBe(false);
  expect(canRemoveMember(true, undefined, 'other')).toBe(false);
});

test('leave warning depends on role and on being the last member', () => {
  expect(leaveWarning(true, 1)).toContain('هتتمسح');
  expect(leaveWarning(true, 3)).toContain('أقدم واحد');
  expect(leaveWarning(false, 3)).toContain('كود دعوة');
});

test('cannot_remove_self maps to Arabic', () => {
  expect(spaceErrorMessage({ message: 'cannot_remove_self' })).toContain('اخرج');
});
