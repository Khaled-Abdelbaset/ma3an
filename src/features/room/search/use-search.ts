import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import type { Cursor, Message } from '../types';
import { aroundMessage, searchPage } from '../local/room';
import { SEARCH_DELAY_MS, SEARCH_PAGE, searchTerm } from './logic';

/** Search of one Room as the person types. Memory only, like the chat itself. */
export function useSearch(spaceId: string, typed: string) {
  const userId = useSession().session?.user.id ?? '';
  const wanted = searchTerm(typed);
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(wanted), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [wanted]);
  // Cleared words clear the results at once; new words wait for a pause in typing.
  const term = wanted === null ? null : settled;

  const query = useInfiniteQuery({
    queryKey: queryKeys.roomSearch(userId, spaceId, term ?? ''),
    queryFn: async ({ pageParam }) =>
      unwrap(await searchPage({ userId, spaceId }, term as string, pageParam)),
    initialPageParam: null as Cursor | null,
    getNextPageParam: (page): Cursor | undefined => {
      const last = page[page.length - 1];
      return page.length < SEARCH_PAGE ? undefined : { createdAt: last.created_at, id: last.id };
    },
    enabled: !!userId && term !== null,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });

  const { hasNextPage, isFetching, fetchNextPage } = query;
  return {
    term,
    results: term === null ? [] : (query.data?.pages.flat() ?? []),
    /** Words are there and no answer for them yet. */
    searching: wanted !== null && (term !== wanted || query.isPending),
    error: term === null ? null : errorText(query.error),
    retry: () => void query.refetch(),
    loadMore: () => {
      if (hasNextPage && !isFetching) void fetchNextPage();
    },
  };
}

export function useAround(spaceId: string, target: Message) {
  const userId = useSession().session?.user.id ?? '';
  const query = useQuery({
    queryKey: queryKeys.roomAround(userId, spaceId, target.id),
    queryFn: async () => unwrap(await aroundMessage({ userId, spaceId }, target)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  return {
    messages: query.data,
    error: errorText(query.error),
    retry: () => void query.refetch(),
  };
}
