import { displayName, formatFinishTime, memberStatuses, statusText, withNickname } from './people';
import type { CheckinRow } from './types';

const row = (user: string, count: number, completed: string | null): CheckinRow => ({
  habit_id: 'h',
  user_id: user,
  day: '2026-12-15',
  count,
  completed_at: completed,
  updated_at: '2026-12-15T00:00:00Z',
});

describe('displayName', () => {
  const names = { profiles: { a: 'Ahmed', b: 'Bassem' }, nicknames: { a: 'حبيبي', b: '  ' } };
  it('prefers my private nickname', () => expect(displayName('a', names)).toBe('حبيبي'));
  it('falls back to the profile name for a blank nickname', () =>
    expect(displayName('b', names)).toBe('Bassem'));
  it('falls back to a generic label', () => expect(displayName('z', names)).toBe('شخص'));
});

describe('formatFinishTime', () => {
  it('formats morning, afternoon, noon and midnight in Arabic digits', () => {
    expect(formatFinishTime(new Date(2026, 11, 15, 7, 40).toISOString())).toBe('٧:٤٠ ص');
    expect(formatFinishTime(new Date(2026, 11, 15, 13, 5).toISOString())).toBe('١:٠٥ م');
    expect(formatFinishTime(new Date(2026, 11, 15, 12, 0).toISOString())).toBe('١٢:٠٠ م');
    expect(formatFinishTime(new Date(2026, 11, 15, 0, 9).toISOString())).toBe('١٢:٠٩ ص');
  });
});

describe('memberStatuses', () => {
  const members = [{ user_id: 'me' }, { user_id: 'x' }, { user_id: 'y' }, { user_id: 'z' }];
  const checkins = [
    row('x', 1, '2026-12-15T09:00:00Z'),
    row('y', 1, '2026-12-15T05:00:00Z'),
    row('me', 0, null),
  ];
  it('puts me first, then finished members by time, then the rest', () => {
    const order = memberStatuses('h', members, checkins, 'me').map((s) => s.userId);
    expect(order).toEqual(['me', 'y', 'x', 'z']);
  });
  it('treats a missing row as not started', () => {
    const z = memberStatuses('h', members, checkins, 'me').find((s) => s.userId === 'z');
    expect(z).toMatchObject({ count: 0, finished: false, completedAt: null });
  });
});

describe('statusText', () => {
  const counter = { kind: 'counter', target: 100 } as const;
  it('shows the finish time', () => {
    const iso = new Date(2026, 11, 15, 7, 40).toISOString();
    expect(statusText({ userId: 'a', count: 100, finished: true, completedAt: iso }, counter)).toBe(
      'خلّصها ٧:٤٠ ص',
    );
  });
  it('shows partial counter progress', () => {
    expect(
      statusText({ userId: 'a', count: 30, finished: false, completedAt: null }, counter),
    ).toBe('٣٠ / ١٠٠');
  });
  it('shows not started', () => {
    expect(statusText({ userId: 'a', count: 0, finished: false, completedAt: null }, counter)).toBe(
      'في الطريق',
    );
  });
});

describe('withNickname', () => {
  const names = { profiles: { a: 'Amal' }, nicknames: { a: 'Habibti', b: 'Bo' } };

  it('sets a nickname without touching the others', () => {
    const next = withNickname(names, 'c', ' Sky ');
    expect(next.nicknames).toEqual({ a: 'Habibti', b: 'Bo', c: 'Sky' });
    expect(next.profiles).toEqual(names.profiles);
  });

  it('clears a nickname when blank or null', () => {
    expect(withNickname(names, 'a', '  ').nicknames).toEqual({ b: 'Bo' });
    expect(withNickname(names, 'a', null).nicknames).toEqual({ b: 'Bo' });
  });

  it('does not change the original', () => {
    withNickname(names, 'a', null);
    expect(names.nicknames.a).toBe('Habibti');
  });
});
