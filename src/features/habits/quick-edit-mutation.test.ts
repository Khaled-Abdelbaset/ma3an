import { MutationObserver, QueryClient } from '@tanstack/react-query';

import type { TodayData } from '@/features/checkins/types';
import { queryKeys } from '@/lib/query/keys';

import type { Habit } from './api';
import { quickEditMutationOptions, type QuickEditVars } from './quick-edit-mutation';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const TODAY = '2026-12-23';
const KEY = queryKeys.today('me', 'sp', TODAY);
const OTHER_DAY = queryKeys.today('me', 'sp', '2026-12-22');
const habit = {
  id: 'h1',
  space_id: 'sp',
  section_id: 's1',
  title: 'Walk',
  kind: 'counter',
  target: 33,
  remind_at: null,
  days: 127,
  days_from: null,
  position: 0,
} as unknown as Habit;
const today = (h: Habit): TodayData => ({ sections: [], habits: [h], members: [], checkins: [] });

let client: QueryClient;

function observer(update: jest.Mock) {
  return new MutationObserver(
    client,
    quickEditMutationOptions({ client, userId: 'me', spaceId: 'sp', update }),
  );
}
const habitIn = (key: readonly unknown[]) => client.getQueryData<TodayData>(key)?.habits[0];
const vars = (target: number): QuickEditVars => ({
  habit,
  edit: { field: 'goal', target },
  today: TODAY,
});

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { mutations: { retry: 0, networkMode: 'always' } } });
  client.setQueryData(KEY, today(habit));
  client.setQueryData(OTHER_DAY, today(habit));
});
afterEach(() => client.clear());

describe('a quick edit as a mutation (#43)', () => {
  it('patches every cached day at once, then keeps the server row', async () => {
    let answer: (value: unknown) => void = () => undefined;
    const update = jest.fn(() => new Promise((resolve) => (answer = resolve)));
    const run = observer(update).mutate(vars(100));
    await new Promise((r) => setTimeout(r, 0));
    expect(habitIn(KEY)?.target).toBe(100);
    expect(habitIn(OTHER_DAY)?.target).toBe(100);
    answer({ data: { ...habit, target: 100, position: 7 }, error: null });
    await run;
    expect(update).toHaveBeenCalledWith(
      'h1',
      expect.objectContaining({ targetText: '100' }),
      undefined,
    );
    expect(habitIn(KEY)?.position).toBe(7);
  });

  it('puts the old habit back when the save fails', async () => {
    const update = jest.fn(async () => ({ data: null, error: 'Nope' }));
    await expect(observer(update).mutate(vars(100))).rejects.toThrow('Nope');
    expect(habitIn(KEY)?.target).toBe(33);
    expect(habitIn(OTHER_DAY)?.target).toBe(33);
  });

  it('sends nothing when nothing changes', async () => {
    const update = jest.fn();
    await observer(update).mutate(vars(33));
    expect(update).not.toHaveBeenCalled();
  });

  it('moves a habit with the section id', async () => {
    const update = jest.fn(async () => ({ data: { ...habit, section_id: 's2' }, error: null }));
    await observer(update).mutate({
      habit,
      edit: { field: 'section', sectionId: 's2' },
      today: TODAY,
    });
    expect(update).toHaveBeenCalledWith('h1', expect.any(Object), 's2');
    expect(habitIn(KEY)?.section_id).toBe('s2');
  });

  it('refreshes Today, the sections and Home afterwards', async () => {
    const spy = jest.spyOn(client, 'invalidateQueries');
    const update = jest.fn(async () => ({ data: { ...habit, target: 50 }, error: null }));
    await observer(update).mutate(vars(50));
    const keys = spy.mock.calls.map(([filters]) => filters?.queryKey);
    expect(keys).toEqual(
      expect.arrayContaining([
        queryKeys.todayOf('me', 'sp'),
        queryKeys.sections('me', 'sp'),
        queryKeys.spaces('me'),
        queryKeys.habit('h1'),
      ]),
    );
  });
});
