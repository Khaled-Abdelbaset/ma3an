import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { saveReaction } from './api';
import { fetchReactions, keptReactions } from './kept';
import { NO_REACTIONS, byTarget, targetKey, toggled, withMine } from './logic';
import type { Reaction, Target } from './logic';

const NONE: Reaction[] = [];

/**
 * The reactions of one Room, kept in the phone's copy like its messages and shown from there
 * first. The Room's Realtime subscription (use-room.ts) refreshes them.
 */
export function useReactions(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const client = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.roomReactions(userId, spaceId),
    queryFn: async () => {
      const known = client.getQueryData<Reaction[]>(queryKeys.roomReactions(userId, spaceId));
      return unwrap(await fetchReactions({ userId, spaceId }, known));
    },
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  useEffect(() => {
    if (!userId) return;
    void keptReactions({ userId, spaceId }).then((kept) => {
      if (!kept) return;
      client.setQueryData<Reaction[]>(
        queryKeys.roomReactions(userId, spaceId),
        (data) => data ?? kept,
      );
    });
  }, [client, userId, spaceId]);
  const rows = query.data ?? NONE;
  const map = useMemo(() => byTarget(rows, userId), [rows, userId]);
  const [error, setError] = useState<string | null>(null);

  const of = useCallback((target: Target) => map.get(targetKey(target)) ?? NO_REACTIONS, [map]);

  /** Picks `emoji`, or takes it back when it is already mine. */
  const toggle = useCallback(
    (target: Target, emoji: string) => {
      const key = queryKeys.roomReactions(userId, spaceId);
      const current = byTarget(client.getQueryData<Reaction[]>(key) ?? NONE, userId);
      const next = toggled(current.get(targetKey(target))?.mine ?? null, emoji);
      void client.cancelQueries({ queryKey: key });
      client.setQueryData<Reaction[]>(key, (old) =>
        withMine(old ?? NONE, userId, spaceId, target, next, new Date().toISOString()),
      );
      void saveReaction(spaceId, target, next).then((result) => {
        if (result.error !== null) setError(result.error);
        // On an error this puts the real reaction back.
        void client.invalidateQueries({ queryKey: key });
      });
    },
    [client, userId, spaceId],
  );

  const clearError = useCallback(() => setError(null), []);

  return { of, toggle, error, clearError };
}
