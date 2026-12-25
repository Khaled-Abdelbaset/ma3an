import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import type { Message } from '../types';
import { useHiddenIds } from '../use-delete-message';
import { starredMessages } from '../local/room';
import { saveStar } from './api';
import { visibleStars, withStar } from './logic';

const NONE: Message[] = [];

/** My starred messages of one Room: the list, which ids are marked, and starring. Memory only. */
export function useStars(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const client = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.roomStars(userId, spaceId),
    queryFn: async () => unwrap(await starredMessages({ userId, spaceId })),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const hidden = useHiddenIds(userId, spaceId);
  const stars = useMemo(() => visibleStars(query.data ?? NONE, hidden), [query.data, hidden]);
  const ids = useMemo(() => new Set(stars.map((m) => m.id)), [stars]);

  /** Marks at once, then tells the server. Returns why it failed, or null. */
  const setStar = useCallback(
    async (message: Message, starred: boolean): Promise<string | null> => {
      const key = queryKeys.roomStars(userId, spaceId);
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<Message[]>(key, (list) => withStar(list ?? [], message, starred));
      const result = await saveStar(message.id, starred);
      // On an error this puts the real list back.
      void client.invalidateQueries({ queryKey: key });
      return result.error;
    },
    [client, userId, spaceId],
  );

  return {
    stars,
    ids,
    setStar,
    loading: query.isPending,
    error: errorText(query.error),
    reload: () => void query.refetch(),
  };
}
