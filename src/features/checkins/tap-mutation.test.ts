import { MutationObserver, QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { hasPendingTap, resetPendingTapsForTests } from './pending-taps';
import { tapMutationOptions, type Tap } from './tap-mutation';
import type { CheckinRow, HabitRow, TodayData } from './types';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const DAY = '2026-12-21';
const KEY = queryKeys.today('me', 's1', DAY);
const habit = { id: 'h1', space_id: 's1', target: 3, kind: 'counter' } as HabitRow;

function row(count: number, over: Partial<CheckinRow> = {}): CheckinRow {
  return {
    habit_id: 'h1',
    user_id: 'me',
    day: DAY,
    count,
    completed_at: count >= 3 ? '2026-12-21T08:00:00Z' : null,
    updated_at: '2026-12-21T08:00:00Z',
    ...over,
  };
}

function today(checkins: CheckinRow[]): TodayData {
  return { sections: [], habits: [habit], members: [], checkins };
}

let client: QueryClient;
const errors: (string | null)[] = [];

function observer(bump: jest.Mock) {
  return new MutationObserver(
    client,
    tapMutationOptions({
      client,
      userId: 'me',
      spaceId: 's1',
      setError: (m) => errors.push(m),
      bump,
    }),
  );
}

const tap = (delta = 1): Tap => ({ habit, delta, day: DAY });
const checkins = () => client.getQueryData<TodayData>(KEY)?.checkins;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { mutations: { retry: 0, networkMode: 'always' } } });
  errors.length = 0;
  resetPendingTapsForTests();
});

afterEach(() => client.clear());

describe('a tap as a mutation', () => {
  it('shows the new count before the server answers, then keeps the server row', async () => {
    client.setQueryData(KEY, today([row(1)]));
    let finish: (r: unknown) => void = () => undefined;
    const bump = jest.fn(() => new Promise((resolve) => (finish = resolve)));
    const pending = observer(bump).mutate(tap());
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(checkins()?.[0].count).toBe(2);
    expect(hasPendingTap('h1')).toBe(true);
    finish({ data: row(2, { updated_at: 'server' }), error: null });
    await pending;
    expect(checkins()?.[0]).toMatchObject({ count: 2, updated_at: 'server' });
    expect(hasPendingTap('h1')).toBe(false);
  });

  it('goes through bump_checkin with the habit, the day and the delta', async () => {
    client.setQueryData(KEY, today([]));
    const bump = jest.fn().mockResolvedValue({ data: row(1), error: null });
    await observer(bump).mutate(tap(10));
    expect(bump).toHaveBeenCalledWith('h1', DAY, 10);
  });

  it('on failure puts my row back, refetches the truth and shows the error', async () => {
    client.setQueryData(KEY, today([row(1)]));
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const bump = jest.fn().mockResolvedValue({ data: null, error: 'تعذّر الحفظ' });
    await observer(bump)
      .mutate(tap())
      .catch(() => undefined);
    expect(checkins()).toEqual([row(1)]);
    expect(errors).toEqual([null, 'تعذّر الحفظ']);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: KEY });
    expect(hasPendingTap('h1')).toBe(false);
  });

  it('removes the row on failure when there was none before', async () => {
    client.setQueryData(KEY, today([]));
    const bump = jest.fn().mockResolvedValue({ data: null, error: 'x' });
    await observer(bump)
      .mutate(tap())
      .catch(() => undefined);
    expect(checkins()).toEqual([]);
  });

  it('writes the server row only after the last of two quick taps is answered', async () => {
    client.setQueryData(KEY, today([row(0)]));
    const answers: ((r: unknown) => void)[] = [];
    const bump = jest.fn(() => new Promise((resolve) => answers.push(resolve)));
    const first = observer(bump).mutate(tap());
    const second = observer(bump).mutate(tap());
    await new Promise((r) => setTimeout(r, 0));
    expect(checkins()?.[0].count).toBe(2);
    answers[0]({ data: row(1, { updated_at: 'first' }), error: null });
    await first;
    // The first answer is already old: the optimistic count stays.
    expect(checkins()?.[0].count).toBe(2);
    expect(hasPendingTap('h1')).toBe(true);
    answers[1]({ data: row(2, { updated_at: 'second' }), error: null });
    await second;
    expect(checkins()?.[0]).toMatchObject({ count: 2, updated_at: 'second' });
    expect(hasPendingTap('h1')).toBe(false);
  });

  it('cannot count past the target even for a big tap', async () => {
    client.setQueryData(KEY, today([row(2)]));
    const bump = jest.fn().mockResolvedValue({ data: row(3), error: null });
    await observer(bump).mutate(tap(100));
    expect(checkins()?.[0].count).toBe(3);
  });
});
