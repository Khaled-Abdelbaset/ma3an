import type { MutationOptions, QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';
import { unwrap } from '@/lib/query/unwrap';

import { bumpCheckin } from './api';
import { applyDelta, findCheckin, rollbackCheckin, upsertCheckin } from './logic';
import { tapFinished, tapStarted } from './pending-taps';
import type { CheckinRow, HabitRow, TodayData } from './types';

export type Tap = { habit: HabitRow; delta: number; day: string };
export type TapContext = {
  key: ReturnType<typeof queryKeys.today>;
  before: CheckinRow | undefined;
};

type Deps = {
  client: QueryClient;
  userId: string;
  spaceId: string;
  /** Called with the translated message when a tap fails, and with null when a new tap starts. */
  setError: (message: string | null) => void;
  /** Injected for tests; the real one calls `bump_checkin`. */
  bump?: typeof bumpCheckin;
};

function patch(
  client: QueryClient,
  key: TapContext['key'],
  change: (list: CheckinRow[]) => CheckinRow[],
) {
  client.setQueryData<TodayData>(key, (data) =>
    data ? { ...data, checkins: change(data.checkins) } : data,
  );
}

/**
 * A tap on a habit as a mutation (docs/DATA_LAYER.md §7). `bump_checkin` is the only write path
 * for check-ins; the client never inserts into `checkins`.
 *  1. onMutate: stop reads of the day, show the new count at once, remember my old row.
 *  2. onSuccess: write the row the server returned, but only when no other tap on the same
 *     habit is still waiting (that answer will be newer).
 *  3. onError: put my row back, fetch the server's truth and show the error.
 */
export function tapMutationOptions(
  deps: Deps,
): MutationOptions<CheckinRow, Error, Tap, TapContext> {
  const { client, userId, spaceId, setError } = deps;
  const bump = deps.bump ?? bumpCheckin;
  return {
    mutationFn: async ({ habit, delta, day }) => unwrap(await bump(habit.id, day, delta)),
    onMutate: async ({ habit, delta, day }) => {
      const key = queryKeys.today(userId, spaceId, day);
      setError(null);
      tapStarted(habit.id);
      await client.cancelQueries({ queryKey: key });
      const current = client.getQueryData<TodayData>(key);
      const before = current ? findCheckin(current.checkins, habit.id, userId) : undefined;
      patch(client, key, (list) => applyDelta(list, habit, userId, day, delta));
      return { key, before };
    },
    onSuccess: (row, { habit }, context) => {
      const left = tapFinished(habit.id);
      if (left > 0 || !context) return;
      patch(client, context.key, (list) => upsertCheckin(list, row));
    },
    onError: async (error, { habit }, context) => {
      const left = tapFinished(habit.id);
      if (context && left <= 0) {
        patch(client, context.key, (list) =>
          rollbackCheckin(list, habit.id, userId, context.before),
        );
      }
      setError(error.message);
      if (context) await client.invalidateQueries({ queryKey: context.key });
    },
  };
}
