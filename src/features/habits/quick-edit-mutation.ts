import type { MutationOptions, QueryClient, QueryKey } from '@tanstack/react-query';

import type { TodayData } from '@/features/checkins/types';
import { invalidateSpaceData } from '@/lib/query/invalidate';
import { queryKeys } from '@/lib/query/keys';
import { unwrap } from '@/lib/query/unwrap';

import { updateHabit, type Habit } from './api';
import { applyQuickEdit, quickEditDraft, type QuickEdit } from './quick-edit';

export type QuickEditVars = { habit: Habit; edit: QuickEdit; today: string };
export type QuickEditContext = { before: [QueryKey, TodayData | undefined][] };

type Deps = {
  client: QueryClient;
  userId: string;
  spaceId: string;
  /** Injected for tests; the real one is the habits API `updateHabit`. */
  update?: typeof updateHabit;
};

/** Replaces one habit in every Today entry of the space (any day that is cached). */
function patchHabit(client: QueryClient, userId: string, spaceId: string, next: Habit) {
  client.setQueriesData<TodayData>({ queryKey: queryKeys.todayOf(userId, spaceId) }, (data) =>
    data ? { ...data, habits: data.habits.map((h) => (h.id === next.id ? next : h)) } : data,
  );
}

/**
 * A quick edit from the habit sheet as a mutation (#43, docs/DATA_LAYER.md §7):
 *  1. onMutate: stop reads of the space's Today, show the change at once in the sheet and the
 *     row (both read the habit from Today), remember the old entries.
 *  2. onSuccess: write the habit the server returned (a moved habit's new position).
 *  3. onError: put the old entries back and fetch the truth.
 *  4. onSettled: everything that shows habits of this space refetches (Today, sections, Home).
 * No write is sent when the change would not change anything.
 */
export function quickEditMutationOptions(
  deps: Deps,
): MutationOptions<Habit, Error, QuickEditVars, QuickEditContext> {
  const { client, userId, spaceId } = deps;
  const update = deps.update ?? updateHabit;
  const todayKey = queryKeys.todayOf(userId, spaceId);
  return {
    mutationFn: async ({ habit, edit, today }) => {
      const change = quickEditDraft(habit, edit, today);
      if (!change) return habit;
      return unwrap(await update(habit.id, change.draft, change.moveToSectionId));
    },
    onMutate: async ({ habit, edit, today }) => {
      await client.cancelQueries({ queryKey: todayKey });
      const before = client.getQueriesData<TodayData>({ queryKey: todayKey });
      patchHabit(client, userId, spaceId, applyQuickEdit(habit, edit, today));
      return { before };
    },
    onSuccess: (saved) => patchHabit(client, userId, spaceId, saved),
    onError: async (_error, _vars, context) => {
      for (const [key, data] of context?.before ?? []) client.setQueryData(key, data);
      await client.invalidateQueries({ queryKey: todayKey });
    },
    onSettled: async (_saved, _error, { habit }) => {
      await Promise.all([
        invalidateSpaceData(client, userId, spaceId),
        client.invalidateQueries({ queryKey: queryKeys.habit(habit.id) }),
      ]);
    },
  };
}
