import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { loadStickers, removeSticker } from './photo-api';
import { photoItemId } from './photo';

/** The room's photo stickers. Refetched whenever the tray opens: the partner may have added one. */
export function usePhotoStickers(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const client = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.roomStickers(userId, spaceId),
    queryFn: async () => unwrap(await loadStickers(spaceId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const ids = useMemo(() => query.data?.map((s) => photoItemId(s.id)) ?? [], [query.data]);
  const live = useMemo(() => (query.data ? new Set(ids) : null), [query.data, ids]);

  const remove = useCallback(
    async (stickerId: string): Promise<string | null> => {
      const result = await removeSticker(stickerId);
      if (result.error !== null) return result.error;
      await client.invalidateQueries({ queryKey: queryKeys.roomStickers(userId, spaceId) });
      return null;
    },
    [client, userId, spaceId],
  );

  return {
    ids,
    live,
    loading: query.isPending,
    error: errorText(query.error),
    reload: () => void query.refetch(),
    remove,
  };
}
