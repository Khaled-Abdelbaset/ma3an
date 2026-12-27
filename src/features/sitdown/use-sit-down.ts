import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { useLocalDay } from '@/features/dates/use-dates';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { requestReminderSync } from '@/features/reminders/sync';
import { unwrap } from '@/lib/query/unwrap';

import { loadSitDown, type Result } from './api';

/** While the sit-down runs, look again this often too: Realtime is only the "look now". */
const LIVE_MS = 8_000;

/** The sit-down of one Room, in memory only. */
export function useSitDown(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const today = useLocalDay();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const query = useQuery({
    queryKey: queryKeys.sitDown(userId, spaceId),
    queryFn: async () => unwrap(await loadSitDown(spaceId)),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
    refetchInterval: (q) => {
      const cycle = q.state.data?.cycle;
      return cycle?.startedAt && !cycle.endedAt ? LIVE_MS : false;
    },
  });
  const { refetch } = query;

  useEffect(() => {
    if (userId && spaceId) void refetch();
  }, [today, userId, spaceId, refetch]);

  /** Runs one change, then reads again. False when it did not happen. */
  async function run<T>(action: () => Promise<Result<T>>): Promise<boolean> {
    setBusy(true);
    setFailed(null);
    const { error } = await action();
    await client.invalidateQueries({ queryKey: queryKeys.sitDown(userId, spaceId) });
    setBusy(false);
    setFailed(error);
    return error === null;
  }

  return {
    data: query.data,
    today,
    loading: query.isLoading,
    busy,
    error: failed ?? query.error?.message ?? null,
    run,
    /** After a change to a day or a promise, so this phone's reminders follow. */
    remind: () => requestReminderSync(),
    reload: () => {
      setFailed(null);
      void refetch();
    },
  };
}
