import { kindOf, queryKeys } from './keys';

describe('query keys', () => {
  it('puts the kind first and the user id second on personal data', () => {
    expect(queryKeys.spaces('u1')).toEqual(['spaces', 'u1']);
    expect(queryKeys.today('u1', 's1', '2026-12-21')).toEqual(['today', 'u1', 's1', '2026-12-21']);
    expect(queryKeys.members('u1', 's1')[1]).toBe('u1');
    expect(queryKeys.people('u1', 's1', 'a,b')[1]).toBe('u1');
  });

  it('gives two accounts different keys for the same space', () => {
    expect(queryKeys.today('u1', 's1', 'd')).not.toEqual(queryKeys.today('u2', 's1', 'd'));
  });

  it('makes the all-days key a prefix of each day key', () => {
    const all = queryKeys.todayOf('u1', 's1');
    expect(queryKeys.today('u1', 's1', '2026-12-21').slice(0, all.length)).toEqual([...all]);
  });

  it('reads the kind of a key', () => {
    expect(kindOf(queryKeys.profile('u1'))).toBe('profile');
    expect(kindOf([])).toBeNull();
    expect(kindOf([42])).toBeNull();
  });
});
