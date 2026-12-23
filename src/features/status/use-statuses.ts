import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { clearStatus, loadStatuses, saveStatus, type NewStatus } from './api';
import { nextExpiry } from './logic';
import type { Status } from './types';

const NONE: Status[] = [];
/** The longest delay a JavaScript timer can hold. */
const MAX_DELAY = 2 ** 31 - 1;

/**
 * The statuses of one couple space, shared by the home, the space screen and the room. Kept in
 * memory only (a mood is private), refreshed by the Realtime bridge, and redrawn at the moment a
 * status expires. Pass null for a space that has none (personal, group).
 */
export function useStatuses(spaceId: string | null) {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const query = useQuery({
    queryKey: queryKeys.statuses(userId, spaceId ?? ''),
    queryFn: async () => unwrap(await loadStatuses(spaceId as string)),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('status'),
    meta: PRIVATE_META,
    // Never show another space's mood while this one loads.
    placeholderData: undefined,
  });
  const rows = query.data ?? NONE;

  const [tick, setTick] = useState(() => Date.now());
  const now = Math.max(tick, query.dataUpdatedAt);
  useEffect(() => {
    const at = nextExpiry(rows, now);
    if (at === null) return;
    const delay = Math.min(MAX_DELAY, Math.max(0, at - Date.now()) + 50);
    const timer = setTimeout(() => setTick(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [rows, now]);

  return { rows, now, userId, loaded: query.data !== undefined };
}

/** Writing my status. The new entry goes into the cache at once; the bridge refetches too. */
export function useStatusActions(spaceId: string) {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const client = useQueryClient();

  const save = useCallback(
    async (input: Omit<NewStatus, 'spaceId'>): Promise<string | null> => {
      const key = queryKeys.statuses(userId, spaceId);
      const result = await saveStatus({ ...input, spaceId });
      if (result.error !== null) return result.error;
      client.setQueryData<Status[]>(key, (rows) => [
        ...(rows ?? []).filter((r) => r.user_id !== userId),
        result.data,
      ]);
      void client.invalidateQueries({ queryKey: key });
      if (input.send) {
        void client.invalidateQueries({ queryKey: queryKeys.roomMessages(userId, spaceId) });
      }
      return null;
    },
    [client, userId, spaceId],
  );

  const clear = useCallback(async (): Promise<string | null> => {
    const key = queryKeys.statuses(userId, spaceId);
    client.setQueryData<Status[]>(key, (rows) =>
      rows?.map((r) =>
        r.user_id === userId ? { ...r, expires_at: new Date(0).toISOString() } : r,
      ),
    );
    const result = await clearStatus(spaceId);
    // On an error this puts the real status back.
    void client.invalidateQueries({ queryKey: key });
    return result.error;
  }, [client, userId, spaceId]);

  return { save, clear };
}
