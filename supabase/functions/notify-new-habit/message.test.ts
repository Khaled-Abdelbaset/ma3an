import {
  buildMessage,
  chunk,
  displayName,
  formatCount,
  isFresh,
  nicknamesForAdder,
  parseHabitId,
  type NicknameRow,
} from './message';

const ID = '0b9b3d0e-5a54-4e5b-9d1c-3f2b8a1c4d5e';

describe('parseHabitId', () => {
  it('reads our trigger body and a webhook body', () => {
    expect(parseHabitId({ habit_id: ID })).toBe(ID);
    expect(parseHabitId({ type: 'INSERT', record: { id: ID } })).toBe(ID);
  });
  it('rejects anything else', () => {
    expect(parseHabitId(null)).toBeNull();
    expect(parseHabitId('x')).toBeNull();
    expect(parseHabitId({ habit_id: 'nope' })).toBeNull();
    expect(parseHabitId({})).toBeNull();
  });
});

describe('isFresh', () => {
  const now = Date.parse('2026-12-15T10:00:00Z');
  it('accepts a habit created moments ago', () => {
    expect(isFresh('2026-12-15T09:59:30Z', now)).toBe(true);
  });
  it('rejects an old habit or a bad date', () => {
    expect(isFresh('2026-12-15T09:00:00Z', now)).toBe(false);
    expect(isFresh('garbage', now)).toBe(false);
  });
});

describe('formatCount', () => {
  it('groups and localises digits', () => {
    expect(formatCount(1000, 'en')).toBe('1,000');
    expect(formatCount(33, 'en')).toBe('33');
    expect(formatCount(1000, 'ar')).toBe('١٬٠٠٠');
    expect(formatCount(100000, 'ar')).toBe('١٠٠٬٠٠٠');
  });
});

describe('displayName (nicknames are private)', () => {
  it("prefers the receiver's own nickname", () => {
    expect(displayName('حبيبي', 'Ahmad', 'ar')).toBe('حبيبي');
  });
  it("falls back to the adder's own name, then a neutral word", () => {
    expect(displayName(null, 'Ahmad', 'en')).toBe('Ahmad');
    expect(displayName('  ', '', 'en')).toBe('Someone in your space');
    expect(displayName(undefined, undefined, 'ar')).toBe('شخص من مساحتك');
  });
});

describe('nicknamesForAdder (a nickname belongs to one space)', () => {
  const row = (owner: string, target: string, space: string, nickname: string): NicknameRow => ({
    owner_id: owner,
    target_user_id: target,
    space_id: space,
    nickname,
  });
  it("keeps each receiver's own nickname for the adder in this space", () => {
    const map = nicknamesForAdder(
      [row('r1', 'adder', 's1', 'حبيبي'), row('r2', 'adder', 's1', 'Boss')],
      'adder',
      's1',
    );
    expect(map.get('r1')).toBe('حبيبي');
    expect(map.get('r2')).toBe('Boss');
  });
  it('ignores the nickname the same receiver gave in another space', () => {
    const map = nicknamesForAdder(
      [row('r1', 'adder', 's2', 'Other space'), row('r1', 'adder', 's1', 'This space')],
      'adder',
      's1',
    );
    expect(map.get('r1')).toBe('This space');
    expect(nicknamesForAdder([row('r1', 'adder', 's2', 'x')], 'adder', 's1').size).toBe(0);
  });
  it('ignores nicknames for other people and blank ones', () => {
    const map = nicknamesForAdder(
      [row('r1', 'someone-else', 's1', 'x'), row('r2', 'adder', 's1', '   ')],
      'adder',
      's1',
    );
    expect(map.size).toBe(0);
  });
});

describe('buildMessage', () => {
  const base = { adderName: 'سارة', habitTitle: 'الاستغفار', spaceTitle: 'البيت' };
  it('names the goal of a counter habit', () => {
    expect(buildMessage({ ...base, lang: 'ar', kind: 'counter', target: 1000 })).toEqual({
      title: 'البيت',
      body: 'سارة أضاف عادة جديدة: الاستغفار ١٬٠٠٠',
    });
  });
  it('leaves the goal out of a check habit and follows the language', () => {
    expect(
      buildMessage({ adderName: 'Sara', habitTitle: 'Fajr', spaceTitle: 'Home', lang: 'en', kind: 'check', target: 1 }),
    ).toEqual({ title: 'Home', body: 'Sara added a new habit: Fajr' });
  });
});

describe('chunk', () => {
  it('splits into groups', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});
