import { QueryClient } from '@tanstack/react-query';

import { resetPendingTapsForTests, tapStarted } from '@/features/checkins/pending-taps';
import type { CheckinRow, HabitRow, TodayData } from '@/features/checkins/types';
import type { TableChange } from '@/features/sync/api';

import { queryKeys } from './query/keys';
import { actionsForChange, onDataChange, patchToday, startRealtimeBridge } from './realtime';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const DAY = '2026-12-21';
const me = 'me';
const partner = 'partner';

function row(over: Partial<CheckinRow> = {}): CheckinRow {
  return {
    habit_id: 'h1',
    user_id: partner,
    day: DAY,
    count: 1,
    completed_at: '2026-12-21T08:00:00Z',
    updated_at: '2026-12-21T08:00:00Z',
    ...over,
  };
}

function today(checkins: CheckinRow[] = []): TodayData {
  return {
    sections: [],
    habits: [{ id: 'h1', space_id: 's1', target: 1 } as HabitRow],
    members: [],
    checkins,
  };
}

function change(
  table: TableChange['table'],
  eventType: TableChange['eventType'],
  r: object | null,
  old: object | null = null,
): TableChange {
  return { table, eventType, row: r as TableChange['row'], old: old as TableChange['old'] };
}

describe('actionsForChange', () => {
  it('refreshes the statuses of the space whose status changed', () => {
    expect(actionsForChange(change('statuses', 'INSERT', { space_id: 's1' }))).toEqual([
      { kind: 'invalidate', what: 'statuses', spaceId: 's1' },
    ]);
  });

  it('patches a check-in and refreshes the home progress', () => {
    const actions = actionsForChange(change('checkins', 'UPDATE', row()));
    expect(actions[0]).toMatchObject({ kind: 'patch-checkin', eventType: 'UPDATE' });
    expect(actions[1]).toEqual({ kind: 'invalidate', what: 'spaces', spaceId: null });
  });

  it('ignores an event without a usable row', () => {
    expect(actionsForChange(change('checkins', 'DELETE', null, null))).toEqual([]);
    expect(actionsForChange(change('checkins', 'UPDATE', { habit_id: 'h1' }))).toEqual([]);
  });

  it('invalidates today, sections and the list when a habit changes', () => {
    const actions = actionsForChange(change('habits', 'INSERT', { id: 'h9', space_id: 's1' }));
    expect(actions.map((a) => (a.kind === 'invalidate' ? a.what : a.kind))).toEqual([
      'today',
      'sections',
      'spaces',
    ]);
    expect(actions.every((a) => a.kind === 'invalidate' && a.spaceId === 's1')).toBe(true);
  });

  it('reads the space from the old row on a delete and falls back to everything', () => {
    const del = actionsForChange(change('habits', 'DELETE', null, { id: 'h9', space_id: 's2' }));
    expect(del[0]).toMatchObject({ spaceId: 's2' });
    const unknown = actionsForChange(change('habits', 'DELETE', null, { id: 'h9' }));
    expect(unknown[0]).toMatchObject({ spaceId: null });
  });

  it('invalidates members, today, people and the list when membership changes', () => {
    const actions = actionsForChange(
      change('space_members', 'DELETE', null, { space_id: 's1', user_id: me }),
    );
    expect(actions.map((a) => (a.kind === 'invalidate' ? a.what : a.kind))).toEqual([
      'members',
      'statuses',
      'today',
      'people',
      'spaces',
    ]);
  });

  it('invalidates the appearance when the space row changes', () => {
    const actions = actionsForChange(change('spaces', 'UPDATE', { id: 's1', title: 'x' }));
    expect(actions[0]).toEqual({ kind: 'invalidate', what: 'appearance', spaceId: 's1' });
    expect(actions).toContainEqual({ kind: 'invalidate', what: 'chatTheme', spaceId: 's1' });
  });
});

describe('patchToday', () => {
  it('adds, replaces and removes one member row without touching others', () => {
    const mine = row({ user_id: me, count: 2 });
    const start = today([mine]);
    const added = patchToday(start, 'INSERT', row());
    expect(added.checkins).toHaveLength(2);
    const replaced = patchToday(added, 'UPDATE', row({ count: 5 }));
    expect(replaced.checkins.find((c) => c.user_id === partner)?.count).toBe(5);
    const removed = patchToday(replaced, 'DELETE', row());
    expect(removed.checkins).toEqual([mine]);
  });
});

describe('startRealtimeBridge', () => {
  let client: QueryClient;
  let emit: (c: TableChange) => void;
  let rejoin: () => void;
  let stop: () => void;
  const unsubscribe = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    resetPendingTapsForTests();
    client = new QueryClient();
    stop = startRealtimeBridge(client, me, {
      subscribe: (onChange, onRejoined) => {
        emit = onChange;
        rejoin = onRejoined;
        return unsubscribe;
      },
    });
  });

  afterEach(() => {
    stop();
    client.clear();
    jest.useRealTimers();
    unsubscribe.mockClear();
  });

  it("writes a partner's check-in into the open Today entry without a request", () => {
    const key = queryKeys.today(me, 's1', DAY);
    client.setQueryData(key, today());
    emit(change('checkins', 'INSERT', row()));
    expect(client.getQueryData<TodayData>(key)?.checkins).toEqual([row()]);
  });

  it('skips another day, another space and a habit it does not hold', () => {
    const other = queryKeys.today(me, 's1', '2026-12-20');
    client.setQueryData(other, today());
    emit(change('checkins', 'INSERT', row()));
    expect(client.getQueryData<TodayData>(other)?.checkins).toEqual([]);
    const key = queryKeys.today(me, 's1', DAY);
    client.setQueryData(key, today());
    emit(change('checkins', 'INSERT', row({ habit_id: 'unknown' })));
    expect(client.getQueryData<TodayData>(key)?.checkins).toEqual([]);
  });

  it('ignores the echo of my own row while my tap is still pending', () => {
    const key = queryKeys.today(me, 's1', DAY);
    client.setQueryData(key, today());
    tapStarted('h1');
    emit(change('checkins', 'UPDATE', row({ user_id: me })));
    expect(client.getQueryData<TodayData>(key)?.checkins).toEqual([]);
    // but a partner's row on the same habit still lands
    emit(change('checkins', 'UPDATE', row()));
    expect(client.getQueryData<TodayData>(key)?.checkins).toHaveLength(1);
  });

  it('makes one invalidation for a burst of habit events', () => {
    const spy = jest.spyOn(client, 'invalidateQueries');
    for (let i = 0; i < 5; i++) emit(change('habits', 'UPDATE', { id: 'h1', space_id: 's1' }));
    expect(spy).not.toHaveBeenCalled();
    jest.advanceTimersByTime(400);
    const keys = spy.mock.calls.map((c) => c[0]?.queryKey);
    expect(keys).toEqual([
      queryKeys.todayOf(me, 's1'),
      queryKeys.sections(me, 's1'),
      queryKeys.spaces(me),
    ]);
  });

  it('refetches my Room when someone joins or leaves a space', () => {
    const spy = jest.spyOn(client, 'invalidateQueries');
    emit(change('space_members', 'INSERT', { space_id: 's1' }));
    jest.advanceTimersByTime(400);
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.myRoom(me) });
  });

  it('refetches everything on screen after a reconnect', () => {
    const spy = jest.spyOn(client, 'invalidateQueries');
    rejoin();
    expect(spy).toHaveBeenCalledWith({ refetchType: 'active' });
  });

  it('tells other listeners (reminder sync) about every change', () => {
    const listener = jest.fn();
    const off = onDataChange(listener);
    emit(change('habits', 'UPDATE', { id: 'h1', space_id: 's1' }));
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    emit(change('habits', 'UPDATE', { id: 'h1', space_id: 's1' }));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('closes the channel and drops pending timers when stopped', () => {
    const spy = jest.spyOn(client, 'invalidateQueries');
    emit(change('habits', 'UPDATE', { id: 'h1', space_id: 's1' }));
    stop();
    jest.advanceTimersByTime(1000);
    expect(unsubscribe).toHaveBeenCalled();
    expect(spy).not.toHaveBeenCalled();
  });
});
