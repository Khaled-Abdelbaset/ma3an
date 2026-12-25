import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { photosPage } from '../local/room';
import { nextCursor } from '../logic';
import type { Cursor } from '../types';
import { useHiddenIds } from '../use-delete-message';

/** The photo messages of one Room, newest first, 30 at a time. Memory only, like the chat. */
export function usePhotos(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const query = useInfiniteQuery({
    queryKey: queryKeys.roomPhotos(userId, spaceId),
    queryFn: async ({ pageParam }) => unwrap(await photosPage({ userId, spaceId }, pageParam)),
    initialPageParam: null as Cursor | null,
    getNextPageParam: (page) => nextCursor(page),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const hidden = useHiddenIds(userId, spaceId);
  const photos = useMemo(
    () => (query.data?.pages.flat() ?? []).filter((m) => !hidden.includes(m.id)),
    [query.data, hidden],
  );
  const { hasNextPage, isFetching, fetchNextPage } = query;
  return {
    photos,
    loading: query.isPending,
    error: errorText(query.error),
    reload: () => void query.refetch(),
    loadMore: () => {
      if (hasNextPage && !isFetching) void fetchNextPage();
    },
  };
}
