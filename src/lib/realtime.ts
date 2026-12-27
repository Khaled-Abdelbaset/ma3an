import type { QueryClient } from '@tanstack/react-query';

import { hasPendingTap } from '@/features/checkins/pending-taps';
import { removeCheckin, upsertCheckin } from '@/features/checkins/logic';
import type { CheckinRow, TodayData } from '@/features/checkins/types';
import { subscribeToAppChanges, type TableChange } from '@/features/sync/api';

import { queryKeys } from './query/keys';

/** What a Realtime event does to the cache (docs/DATA_LAYER.md §8). */
export type CacheAction =
  | { kind: 'patch-checkin'; eventType: TableChange['eventType']; row: CheckinRow }
  | {
      kind: 'invalidate';
      what:
        | 'spaces'
        | 'today'
        | 'sections'
        | 'members'
        | 'people'
        | 'appearance'
        | 'statuses'
        | 'dates'
        | 'memories'
        | 'sitDown'
        | 'chatTheme';
      /** Null when the event does not say which space (a delete carries only its key). */
      spaceId: string | null;
    };

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/**
 * Pure: the cache actions for one event. A check-in is patched into the open Today entry with no
 * request; anything structural (habits, members, the space row) invalidates what depends on it.
 */
export function actionsForChange(change: TableChange): CacheAction[] {
  const source = change.row ?? change.old;
  if (!source) return [];
  switch (change.table) {
    case 'checkins': {
      const row = source as unknown as CheckinRow;
      if (!row.habit_id || !row.user_id || !row.day) return [];
      return [
        { kind: 'patch-checkin', eventType: change.eventType, row },
        // Progress and the streak on Home depend on every member's check-ins.
        { kind: 'invalidate', what: 'spaces', spaceId: null },
      ];
    }
    case 'habits': {
      const spaceId = text(source.space_id);
      return [
        { kind: 'invalidate', what: 'today', spaceId },
        { kind: 'invalidate', what: 'sections', spaceId },
        { kind: 'invalidate', what: 'spaces', spaceId },
      ];
    }
    case 'space_members': {
      const spaceId = text(source.space_id);
      return [
        { kind: 'invalidate', what: 'members', spaceId },
        // A partner who left takes their status with them.
        { kind: 'invalidate', what: 'statuses', spaceId },
        { kind: 'invalidate', what: 'today', spaceId },
        { kind: 'invalidate', what: 'people', spaceId },
        { kind: 'invalidate', what: 'spaces', spaceId },
      ];
    }
    // A delete carries only the id, so it may name no space.
    case 'special_dates':
      return [{ kind: 'invalidate', what: 'dates', spaceId: text(source.space_id) }];
    case 'memories':
      return [{ kind: 'invalidate', what: 'memories', spaceId: text(source.space_id) }];
    // The items themselves never travel: a cycle's `rev` says there is something to read.
    case 'sit_settings':
    case 'sit_cycles':
    case 'sit_promises':
      return [{ kind: 'invalidate', what: 'sitDown', spaceId: text(source.space_id) }];
    case 'statuses':
      return [{ kind: 'invalidate', what: 'statuses', spaceId: text(source.space_id) }];
    case 'spaces': {
      const spaceId = text(source.id);
      return [
        { kind: 'invalidate', what: 'appearance', spaceId },
        // My partner may have changed the chat's theme.
        { kind: 'invalidate', what: 'chatTheme', spaceId },
        { kind: 'invalidate', what: 'spaces', spaceId },
      ];
    }
  }
}

/** Pure: Today data with one check-in event applied (the same helpers the optimistic tap uses). */
export function patchToday(
  data: TodayData,
  eventType: TableChange['eventType'],
  row: CheckinRow,
): TodayData {
  return {
    ...data,
    checkins:
      eventType === 'DELETE'
        ? removeCheckin(data.checkins, row.habit_id, row.user_id)
        : upsertCheckin(data.checkins, row),
  };
}

/** Writes a check-in event into every open Today entry that holds its habit, for its day. */
function patchOpenToday(client: QueryClient, userId: string, action: CacheAction) {
  if (action.kind !== 'patch-checkin') return;
  const { row, eventType } = action;
  // Taps of mine still in flight: their own answer will carry the truth.
  if (row.user_id === userId && hasPendingTap(row.habit_id)) return;
  for (const [key, data] of client.getQueriesData<TodayData>({
    queryKey: ['today', userId],
  })) {
    if (!data || key[3] !== row.day) continue;
    if (!data.habits.some((h) => h.id === row.habit_id)) continue;
    client.setQueryData<TodayData>(key, patchToday(data, eventType, row));
  }
}

function invalidate(client: QueryClient, userId: string, action: CacheAction) {
  if (action.kind !== 'invalidate') return;
  const { what, spaceId } = action;
  const keyFor = {
    spaces: () => queryKeys.spaces(userId),
    today: () => (spaceId ? queryKeys.todayOf(userId, spaceId) : (['today', userId] as const)),
    sections: () =>
      spaceId ? queryKeys.sections(userId, spaceId) : (['sections', userId] as const),
    members: () => (spaceId ? queryKeys.members(userId, spaceId) : (['members', userId] as const)),
    people: () => (spaceId ? queryKeys.peopleOf(userId, spaceId) : (['people', userId] as const)),
    appearance: () =>
      spaceId ? queryKeys.appearance(userId, spaceId) : (['appearance', userId] as const),
    statuses: () => (spaceId ? queryKeys.statuses(userId, spaceId) : (['status', userId] as const)),
    dates: () => (spaceId ? queryKeys.roomDates(userId, spaceId) : queryKeys.allRoomDates(userId)),
    chatTheme: () =>
      spaceId ? queryKeys.chatTheme(userId, spaceId) : queryKeys.allChatThemes(userId),
    memories: () =>
      spaceId ? queryKeys.roomMemories(userId, spaceId) : queryKeys.allRoomMemories(userId),
    sitDown: () => (spaceId ? queryKeys.sitDown(userId, spaceId) : queryKeys.allSitDown(userId)),
  }[what]();
  void client.invalidateQueries({ queryKey: keyFor });
  // A partner who joins or leaves the Room changes its card (MA3-322).
  if (what === 'members') void client.invalidateQueries({ queryKey: queryKeys.myRoom(userId) });
}

type Subscribe = typeof subscribeToAppChanges;

/** Listeners that are not screens, e.g. the reminder sync, told about every data change. */
const changeListeners = new Set<() => void>();

/** Calls `listener` whenever any watched table changes. Returns an unsubscribe function. */
export function onDataChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

/**
 * Connects the one Realtime channel to the cache. Check-ins are written straight into Today;
 * everything else is invalidated after a short pause, so a burst of events makes one refetch.
 * After the channel reconnects every open screen's data is refetched, because Realtime does not
 * replay what happened while it was down. Returns a stop function.
 */
export function startRealtimeBridge(
  client: QueryClient,
  userId: string,
  options: { subscribe?: Subscribe; debounceMs?: number } = {},
): () => void {
  const subscribe = options.subscribe ?? subscribeToAppChanges;
  const debounceMs = options.debounceMs ?? 350;
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  function later(action: CacheAction) {
    if (action.kind !== 'invalidate') return;
    const id = `${action.what}:${action.spaceId ?? '*'}`;
    const existing = timers.get(id);
    if (existing) clearTimeout(existing);
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id);
        invalidate(client, userId, action);
      }, debounceMs),
    );
  }

  const unsubscribe = subscribe(
    (change) => {
      for (const action of actionsForChange(change)) {
        if (action.kind === 'patch-checkin') patchOpenToday(client, userId, action);
        else later(action);
      }
      changeListeners.forEach((listener) => listener());
    },
    () => {
      void client.invalidateQueries({ refetchType: 'active' });
      changeListeners.forEach((listener) => listener());
    },
  );

  return () => {
    unsubscribe();
    timers.forEach((timer) => clearTimeout(timer));
    timers.clear();
  };
}
